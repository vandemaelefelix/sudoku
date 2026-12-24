//! Runs the attempts of one request side by side and counts them in index order (ADR-038). The answer is the one of
//! a loop over the indexes, whatever attempt finishes first.

use std::collections::BTreeMap;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;

use crate::stop::Stop;

/// The rank that ends the search.
pub(crate) const HIT: u32 = 0;

/// The stack of one more thread. The deepest recursion, the cut of a layout, has one level for each of 64 cells.
const STACK: usize = 1 << 20;

/// What one attempt made, with its rank (lower is better), and its units of work.
pub(crate) struct Outcome<P> {
    pub(crate) puzzle: Option<(u32, P)>,
    pub(crate) work: u64,
}

struct Walk<P> {
    issued: u32,
    /// The first index that is not counted yet.
    next: u32,
    /// Finished attempts that wait for a lower index.
    waiting: BTreeMap<u32, Outcome<P>>,
    work: u64,
    best: Option<(u32, P)>,
    done: bool,
}

impl<P> Walk<P> {
    fn count(&mut self, attempts: u32, work_limit: u64) {
        while !self.done {
            let Some(outcome) = self.waiting.remove(&self.next) else { break };
            self.next += 1;
            self.work += outcome.work;
            if let Some((rank, puzzle)) = outcome.puzzle {
                if self.best.as_ref().is_none_or(|&(kept, _)| rank < kept) {
                    self.best = Some((rank, puzzle));
                }
            }
            let hit = self.best.as_ref().is_some_and(|&(rank, _)| rank == HIT);
            // The work limit stops the search for a better puzzle, never the search for the first one.
            self.done = hit || self.next >= attempts || (self.best.is_some() && self.work >= work_limit);
        }
    }
}

/// Stops the other threads when this one panics. Else they wait for its index until the last attempt.
struct StopOnPanic<'a>(&'a AtomicU32);

impl Drop for StopOnPanic<'_> {
    fn drop(&mut self) {
        if std::thread::panicking() {
            self.0.store(0, Ordering::Relaxed);
        }
    }
}

/// The puzzle of the lowest index with the rank `HIT`, else the first one of the best rank. It comes with the work of
/// all counted attempts. `run` must give the same outcome for the same index, unless its `Stop` is cancelled.
///
/// The first attempt runs alone, because it often hits. Then up to `threads` threads run, with this one.
pub(crate) fn walk<P: Send>(
    attempts: u32,
    work_limit: u64,
    threads: usize,
    run: impl Fn(u32, Stop) -> Outcome<P> + Sync,
) -> Option<(P, u64)> {
    let walk = Mutex::new(Walk { issued: 0, next: 0, waiting: BTreeMap::new(), work: 0, best: None, done: false });
    let end = AtomicU32::new(attempts.max(1));
    // False when no attempt is left.
    let step = || {
        let _guard = StopOnPanic(&end);
        let index = {
            let mut walk = walk.lock().expect("no panic");
            if walk.done || walk.issued >= end.load(Ordering::Relaxed) {
                return false;
            }
            walk.issued += 1;
            walk.issued - 1
        };
        let outcome = run(index, Stop::attempt(&end, index));
        let mut walk = walk.lock().expect("no panic");
        if index >= end.load(Ordering::Relaxed) {
            return true;
        }
        if outcome.puzzle.as_ref().is_some_and(|&(rank, _)| rank == HIT) {
            end.fetch_min(index + 1, Ordering::Relaxed);
        }
        walk.waiting.insert(index, outcome);
        walk.count(attempts.max(1), work_limit);
        if walk.done {
            end.store(0, Ordering::Relaxed);
        }
        true
    };
    let rest = || while step() {};
    if step() && end.load(Ordering::Relaxed) > 1 {
        std::thread::scope(|scope| {
            for _ in 1..threads {
                // A thread that does not start changes only the time.
                let _ = std::thread::Builder::new().stack_size(STACK).spawn_scoped(scope, rest);
            }
            rest();
        });
    }
    let walk = walk.into_inner().expect("no panic");
    walk.best.map(|(_, puzzle)| (puzzle, walk.work))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicU32;
    use std::time::Duration;

    const THREADS: [usize; 4] = [1, 2, 4, 8];

    fn outcome(rank: u32, index: u32) -> Outcome<u32> {
        Outcome { puzzle: Some((rank, index)), work: 10 }
    }

    #[test]
    fn the_lowest_hit_wins_although_a_higher_one_finishes_first() {
        for threads in THREADS {
            let found = walk(100, u64::MAX, threads, |index, _| {
                if index == 3 {
                    std::thread::sleep(Duration::from_millis(30));
                }
                outcome(u32::from(index != 3 && index < 8), index)
            });
            assert_eq!(found, Some((3, 40)), "{threads} threads");
        }
    }

    #[test]
    fn without_a_hit_the_first_of_the_best_rank_wins() {
        for threads in THREADS {
            let found = walk(20, u64::MAX, threads, |index, _| outcome(if index % 7 == 5 { 1 } else { 2 }, index));
            assert_eq!(found, Some((5, 200)), "{threads} threads");
        }
    }

    #[test]
    fn the_work_limit_counts_the_attempts_in_index_order() {
        for threads in THREADS {
            // The attempts 0 to 4 reach the limit. The hit of attempt 5 comes too late.
            let found = walk(100, 45, threads, |index, _| outcome(if index == 5 { HIT } else { 100 - index }, index));
            assert_eq!(found, Some((4, 50)), "{threads} threads");
        }
    }

    #[test]
    fn the_work_limit_does_not_stop_the_search_for_the_first_puzzle() {
        for threads in THREADS {
            let found = walk(100, 1, threads, |index, _| {
                let puzzle = (index == 6).then_some((2, index));
                Outcome { puzzle, work: 10 }
            });
            assert_eq!(found, Some((6, 70)), "{threads} threads");
        }
    }

    #[test]
    fn a_hit_cancels_the_higher_attempts_and_no_lower_one() {
        let cancelled = AtomicU32::new(0);
        let found = walk(100, u64::MAX, 4, |index, stop| {
            if index == 2 {
                std::thread::sleep(Duration::from_millis(50));
                assert!(!stop.cancelled());
            }
            if index == 3 {
                // It ends only when the hit of attempt 4 cancels it, or the test hangs.
                while !stop.cancelled() {
                    std::thread::yield_now();
                }
                cancelled.fetch_add(1, Ordering::Relaxed);
            }
            outcome(u32::from(index != 2), index)
        });
        assert_eq!(found, Some((2, 30)));
    }

    #[test]
    fn a_panic_on_a_thread_reaches_the_caller() {
        for threads in THREADS {
            let caught = std::panic::catch_unwind(|| {
                walk(u32::MAX, u64::MAX, threads, |index, _| {
                    assert!(index != 5, "attempt 5 fails");
                    outcome(1, index)
                })
            });
            assert!(caught.is_err(), "{threads} threads");
        }
    }
}
