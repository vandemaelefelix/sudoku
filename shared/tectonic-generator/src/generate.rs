//! The search for one puzzle: a layout, a carve to the level and an adjustment of the hard steps. The rules come
//! from ADR-036 and step 3 of `docs/research/2026-12-23-tectonic-generator-performance/report.md`.

use crate::carver::Carver;
use crate::grade::{grade_until, Grade};
use crate::grid::Grid;
use crate::layout::{self, Filled};
use crate::ranges::step_range;
use crate::rng::Rng;
use crate::stop::Stop;
use crate::topology::Layout;
use crate::walk::{walk, Outcome, HIT};
use crate::Level;

/// The bound for settings whose attempts cost almost nothing. The work limit stops all others much sooner.
pub const MAX_ATTEMPTS: u32 = 100_000;

/// The units of all attempts together after which the search ends with the best puzzle. The walk counts them in
/// index order, so it can pass the limit by one attempt.
pub const WORK_LIMIT: u64 = 1_900_000;

/// The units of all stages together at which one attempt stops. It does not depend on the other attempts, so that
/// an attempt gives the same result in every run.
pub const ATTEMPT_LIMIT: u64 = 900_000;

/// More threads than this do not shorten the worst time on a phone with 4 fast and 4 slow cores.
const MAX_THREADS: usize = 4;

/// The attempts of `generate_unadjusted`. A level that does not exist would else take all of `MAX_ATTEMPTS`.
const UNADJUSTED_ATTEMPTS: u32 = 200;

/// The times that the first attempt asks for a layout. The first puzzle must not depend on the work limit.
const FIRST_LAYOUTS: u32 = 200;

/// The most patches that one Hard or Expert carve carves again before it gives up its level.
const PATCH_LIMIT: u32 = 100;

/// A patch is a square of 7 x 7 cells. The grid edge cuts it off. With 5 x 5 cells, fewer than two of three Hard
/// puzzles of 8 x 7 with region size 9 came into their range. With region size 4, 5 x 5 cells hit Hard less often at
/// 8 x 8: 79 against 100 of 192 puzzles.
const PATCH_REACH: usize = 3;

/// The most changes that may move the hard steps of one puzzle into the range.
const ADJUST_LIMIT: u32 = 100;

/// One part in this many of the limit of one attempt stays free for the grade, so that the carve does not use it all.
const GRADE_SHARE: u64 = 5;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Request {
    pub seed: u32,
    pub rows: u32,
    pub cols: u32,
    pub level: Level,
    pub max_region_size: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Puzzle {
    pub request: Request,
    /// The grade of the puzzle. It differs from the requested level after a miss (ADR-036).
    pub level: Level,
    pub hard_steps: u32,
    pub region_of: Vec<u32>,
    /// The digit of each given, and 0 for each other cell.
    pub givens: Vec<u8>,
    pub solution: Vec<u8>,
    /// The units of all counted attempts, not only of this puzzle.
    pub work: u64,
}

/// The puzzle for a request. The same request gives the same puzzle on every target and on every count of threads.
/// `None` for rows or columns outside 2 to 50, a maximum region size outside 4 to 9 (from 5 over 64 cells), or when
/// no layout is found.
pub fn generate(request: Request) -> Option<Puzzle> {
    generate_with_limit(request, WORK_LIMIT, MAX_ATTEMPTS)
}

/// As `generate`. The work limit stops the search for a better puzzle. The first complete puzzle always finishes.
/// A work limit of `u64::MAX` also removes the limit of one attempt.
pub fn generate_with_limit(request: Request, work_limit: u64, max_attempts: u32) -> Option<Puzzle> {
    let cores = std::thread::available_parallelism().map_or(1, |cores| cores.get());
    generate_on_threads(request, work_limit, max_attempts, cores.min(MAX_THREADS))
}

/// As `generate_with_limit`, on up to `threads` threads. The count changes only the time.
pub fn generate_on_threads(request: Request, work_limit: u64, max_attempts: u32, threads: usize) -> Option<Puzzle> {
    search(request, work_limit, max_attempts, threads, true)
}

/// The first puzzle of the level, without the adjustment. It measures the ranges, which the adjustment aims at.
pub fn generate_unadjusted(request: Request) -> Option<Puzzle> {
    search(request, u64::MAX, UNADJUSTED_ATTEMPTS, 1, false)
}

fn search(request: Request, work_limit: u64, attempts: u32, threads: usize, adjust: bool) -> Option<Puzzle> {
    let Request { rows, cols, max_region_size, .. } = request;
    if !layout::is_allowed(rows, cols, max_region_size) {
        return None;
    }
    let limit = if work_limit == u64::MAX { u64::MAX } else { work_limit.min(ATTEMPT_LIMIT) };
    let found = walk(attempts, work_limit, threads, |index, stop| {
        let mut search = Search::new(request, index, limit, adjust, stop);
        let puzzle = search.run().map(|puzzle| (rank(&puzzle, adjust), puzzle));
        Outcome { puzzle, work: search.work }
    });
    found.map(|(puzzle, work)| Puzzle { work, ..puzzle })
}

pub fn to_json(puzzle: &Puzzle) -> String {
    fn list<T: ToString>(items: &[T]) -> String {
        items.iter().map(T::to_string).collect::<Vec<_>>().join(",")
    }
    format!(
        r#"{{"level":{},"hardSteps":{},"regionOf":[{}],"givens":[{}],"solution":[{}]}}"#,
        puzzle.level as u32,
        puzzle.hard_steps,
        list(&puzzle.region_of),
        list(&puzzle.givens),
        list(&puzzle.solution),
    )
}

/// Lower is better: the distance in levels. At the same distance, a lower level beats a higher one.
fn fallback_rank(graded: Level, wanted: Level) -> u32 {
    2 * (graded as u32).abs_diff(wanted as u32) + u32::from(graded > wanted)
}

/// How far the hard steps are from the range, in steps times 10 000, so that the range needs no floats.
fn range_distance(hard_steps: u32, cells: usize, (low, high): (u32, u32)) -> u64 {
    let (steps, cells) = (u64::from(hard_steps) * 10_000, cells as u64);
    (u64::from(low) * cells).saturating_sub(steps).max(steps.saturating_sub(u64::from(high) * cells))
}

/// The bits of a rank that hold the distance from the range. A grid of 2500 cells needs 25.
const DISTANCE_BITS: u32 = 25;

/// `HIT` for the level in its range. Else the fallback order, where a level hit outside the range comes first. Among
/// those, the one nearer to the range ranks first.
fn rank(puzzle: &Puzzle, adjust: bool) -> u32 {
    let Request { level, max_region_size, .. } = puzzle.request;
    let range = if adjust { step_range(level, max_region_size) } else { None };
    let cells = puzzle.region_of.len();
    let distance = match range {
        Some(range) if puzzle.level == level => range_distance(puzzle.hard_steps, cells, range),
        _ => 0,
    };
    if puzzle.level == level && distance == 0 {
        HIT
    } else {
        ((1 + fallback_rank(puzzle.level, level)) << DISTANCE_BITS) + distance as u32
    }
}

/// The state of one attempt.
struct Search<'s> {
    request: Request,
    grid: Grid,
    rng: Rng,
    /// The units of the finished stages. A live carver counts its own.
    work: u64,
    /// The units at which the attempt stops.
    limit: u64,
    /// The first attempt has no limit for its layout, its first pass and its first grade.
    first: bool,
    adjust: bool,
    stop: Stop<'s>,
}

/// One carved layout and the carver that holds its givens.
struct Attempt<'a> {
    layout: &'a Layout,
    carver: Carver<'a>,
}

impl<'s> Search<'s> {
    /// `request` must have an allowed size.
    fn new(request: Request, index: u32, limit: u64, adjust: bool, stop: Stop<'s>) -> Self {
        Search {
            request,
            grid: Grid::new(request.rows as usize, request.cols as usize),
            rng: Rng::for_attempt(request.seed, index),
            work: 0,
            limit,
            first: index == 0,
            adjust,
            stop,
        }
    }

    fn run(&mut self) -> Option<Puzzle> {
        let filled = if self.first { (0..FIRST_LAYOUTS).find_map(|_| self.fill()) } else { self.fill() };
        filled.and_then(|filled| self.attempt(filled))
    }

    fn fill(&mut self) -> Option<Filled> {
        let max = self.request.max_region_size as usize;
        let stop = if self.first { self.stop } else { self.stop.at(self.limit) };
        (0..layout::LAYOUT_TRIES).find_map(|_| layout::build(&self.grid, max, &mut self.rng, &mut self.work, stop))
    }

    fn attempt(&mut self, filled: Filled) -> Option<Puzzle> {
        let Request { rows, cols, level, max_region_size, .. } = self.request;
        let layout = Layout::new(rows, cols, &filled.region_of);
        let mut attempt = Attempt { layout: &layout, carver: Carver::new(&layout, &filled.solution, level) };
        attempt.carver.cancel_with(self.stop);
        self.carve(&mut attempt);
        let stop = if self.first { self.stop } else { self.grade_stop(&attempt) };
        let mut graded = self.grade(&attempt, stop)?;
        if self.adjust && graded.level == level {
            if let Some(range) = step_range(level, max_region_size) {
                graded = self.tune(&mut attempt, range, graded);
            }
        }
        let givens = attempt.carver.givens();
        self.work += attempt.carver.work();
        self.puzzle(graded, filled, givens)
    }

    fn puzzle(&self, graded: Grade, filled: Filled, givens: Vec<u8>) -> Option<Puzzle> {
        // The carver keeps the board solvable by the level. A release build does not trust that: a puzzle that breaks
        // the rule is dropped.
        (graded.solved && graded.level <= self.request.level).then_some(Puzzle {
            request: self.request,
            level: graded.level,
            hard_steps: graded.hard_steps,
            region_of: filled.region_of,
            givens,
            solution: filled.solution,
            work: 0,
        })
    }

    /// The work at which the carver stops.
    fn carve_limit(&self) -> u64 {
        self.limit - self.limit / GRADE_SHARE
    }

    /// Gives the carver the work that is left.
    fn limit_carver(&self, attempt: &mut Attempt) {
        attempt.carver.set_budget(self.carve_limit().saturating_sub(self.work));
    }

    fn spent(&self, attempt: &Attempt) -> bool {
        self.stop.at(self.carve_limit()).hit(self.work + attempt.carver.work())
    }

    /// The limit of a grade is the one of the attempt, without what the live carver used.
    fn grade_stop(&self, attempt: &Attempt) -> Stop<'s> {
        self.stop.at(self.limit.saturating_sub(attempt.carver.work()))
    }

    fn grade(&mut self, attempt: &Attempt, stop: Stop) -> Option<Grade> {
        grade_until(attempt.layout, &attempt.carver.givens(), &mut self.work, stop)
    }

    /// Removes the givens in random order. True when one of the removals needs the requested level. The later
    /// removals only take givens away, so the level stays needed until a restore.
    fn remove_all(&mut self, attempt: &mut Attempt, mut cells: Vec<usize>) -> bool {
        #[cfg(test)]
        self.assert_current_budget(attempt);
        self.rng.shuffle(&mut cells);
        let mut needed = false;
        for cell in cells {
            needed |= attempt.carver.remove(cell).needed == self.request.level;
        }
        needed
    }

    /// The cells at most `PATCH_REACH` rows and columns away from a random cell.
    fn patch(&mut self) -> Vec<usize> {
        let Grid { rows, cols, .. } = self.grid;
        let centre = self.rng.below((rows * cols) as u32) as usize;
        let around = |at: usize, end: usize| at.saturating_sub(PATCH_REACH)..end.min(at + PATCH_REACH + 1);
        around(centre / cols, rows)
            .flat_map(|row| around(centre % cols, cols).map(move |col| row * cols + col))
            .collect()
    }

    /// One pass seldom needs a Hard or Expert technique on a large grid. For these levels, random patches get their
    /// givens back and lose them again in a new order, until a removal needs the level.
    fn carve(&mut self, attempt: &mut Attempt) {
        if !self.first {
            self.limit_carver(attempt);
        }
        let mut reached = self.remove_all(attempt, (0..self.grid.cells()).collect());
        self.limit_carver(attempt);
        if self.request.level < Level::Hard {
            return;
        }
        let first_pass = attempt.carver.clone();
        for _ in 0..PATCH_LIMIT {
            if reached || self.spent(attempt) {
                break;
            }
            let patch = self.patch();
            for &cell in &patch {
                attempt.carver.restore(cell);
            }
            reached = self.remove_all(attempt, patch);
        }
        // Patches without the level only move the givens at random, and a cut patch keeps the restored ones. A work
        // limit must not make the puzzle worse, so the carve goes back to the first pass.
        if !reached {
            self.undo(attempt, &first_pass);
        }
    }

    /// Goes back to the givens of `before`.
    fn undo<'a>(&self, attempt: &mut Attempt<'a>, before: &Carver<'a>) {
        attempt.carver.reset(before);
        self.limit_carver(attempt);
    }

    /// Too many hard steps: a few givens come back. Too few: a patch is carved again. Only a change that keeps the
    /// level and comes nearer to the range stays, so that no given comes back without a gain.
    fn tune(&mut self, attempt: &mut Attempt, range: (u32, u32), mut graded: Grade) -> Grade {
        let cells = self.grid.cells();
        let high = u64::from(range.1) * cells as u64;
        let distance = |grade: Grade| range_distance(grade.hard_steps, cells, range);
        for _ in 0..ADJUST_LIMIT {
            if distance(graded) == 0 || self.spent(attempt) {
                break;
            }
            // The grades since the last patch count against the budget too.
            self.limit_carver(attempt);
            let before = attempt.carver.clone();
            if u64::from(graded.hard_steps) * 10_000 > high {
                let givens = attempt.carver.givens();
                let mut hidden: Vec<usize> = (0..givens.len()).filter(|&cell| givens[cell] == 0).collect();
                self.rng.shuffle(&mut hidden);
                // Many givens at once while the puzzle is far from the range.
                for &cell in hidden.iter().take(1 + (distance(graded) / 40_000) as usize) {
                    attempt.carver.restore(cell);
                }
            } else {
                let patch = self.patch();
                for &cell in &patch {
                    attempt.carver.restore(cell);
                }
                self.remove_all(attempt, patch);
            }
            let stop = self.grade_stop(attempt);
            let Some(changed) = self.grade(attempt, stop) else {
                self.undo(attempt, &before);
                break;
            };
            if changed.level == self.request.level && distance(changed) < distance(graded) {
                graded = changed;
            } else {
                self.undo(attempt, &before);
            }
        }
        graded
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    impl Search<'_> {
        /// The first pass of the first attempt has no budget.
        pub(super) fn assert_current_budget(&self, attempt: &Attempt) {
            let budget = attempt.carver.budget();
            let left = self.carve_limit().saturating_sub(self.work);
            assert!(budget == left || (budget == u64::MAX && self.first), "budget {budget}, left {left}");
        }
    }

    fn request(level: Level) -> Request {
        Request { seed: 3, rows: 8, cols: 7, level, max_region_size: 9 }
    }

    // `remove_all` checks the budget of the carver. The adjustment grades between its patches.
    #[test]
    fn the_carver_budget_counts_the_grades_of_the_adjustment() {
        for seed in 0..12 {
            generate_with_limit(Request { seed, ..request(Level::Hard) }, 10_000_000, MAX_ATTEMPTS);
        }
    }

    fn puzzle_of(level: Level, hard_steps: u32) -> Puzzle {
        let (region_of, givens, solution) = (vec![0; 100], Vec::new(), Vec::new());
        Puzzle { request: request(Level::Hard), level, hard_steps, region_of, givens, solution, work: 0 }
    }

    #[test]
    fn only_the_level_in_its_range_is_a_hit() {
        let (low, high) = step_range(Level::Hard, 9).unwrap();
        // 100 cells, so that the hard steps are the range in hundredths.
        let rank_of = |level, steps: u32| rank(&puzzle_of(level, steps), true);
        assert_eq!(rank_of(Level::Hard, low.div_ceil(100)), HIT);
        assert!(rank_of(Level::Hard, high / 100 + 1) > HIT);
        assert!(rank_of(Level::Medium, low.div_ceil(100)) > rank_of(Level::Hard, 100));
        assert!(rank_of(Level::Medium, 0) < rank_of(Level::Easy, 0));
        assert_eq!(rank(&puzzle_of(Level::Hard, high / 100 + 1), false), HIT);
    }

    #[test]
    fn a_nearer_level_hit_outside_the_range_ranks_first() {
        let (low, high) = step_range(Level::Hard, 9).unwrap();
        let rank_of = |steps: u32| rank(&puzzle_of(Level::Hard, steps), true);
        assert!(rank_of(high / 100 + 1) < rank_of(high / 100 + 5));
        assert!(rank_of(low / 100 - 1) < rank_of(0));
        // A level hit far from the range still beats a level miss.
        assert!(rank_of(100) < rank(&puzzle_of(Level::Medium, low.div_ceil(100)), true));
    }

    // Else the distance spills into the rank of a level miss.
    #[test]
    fn the_largest_distance_of_the_largest_grid_fits_below_the_rank() {
        let puzzle = Puzzle { region_of: vec![0; 2500], ..puzzle_of(Level::Hard, 2500) };
        assert_eq!(rank(&puzzle, true) >> DISTANCE_BITS, 1);
    }

    #[test]
    fn a_stopped_grade_gives_no_grade_and_a_stopped_layout_gives_none() {
        for (rows, cols, max) in [(8, 7, 5), (8, 8, 4)] {
            let grid = Grid::new(rows as usize, cols as usize);
            let filled = crate::layout::build_layout(rows, cols, max, 1).unwrap();
            let layout = Layout::new(rows, cols, &filled.region_of);
            let stopped = Stop::NEVER.at(0);
            let empty = vec![0; layout.cells()];
            assert_eq!(grade_until(&layout, &empty, &mut 0, stopped), None);
            // A solved board needs no more work, so its grade is true.
            assert!(grade_until(&layout, &filled.solution, &mut 0, stopped).is_some_and(|grade| grade.solved));
            let mut work = 0;
            assert_eq!(layout::build(&grid, max as usize, &mut Rng::new(1), &mut work, stopped), None);
            assert_eq!(work, 0);
        }
    }

    #[test]
    fn a_grade_above_the_level_or_without_a_solution_gives_no_puzzle() {
        let search = Search::new(request(Level::Medium), 0, ATTEMPT_LIMIT, true, Stop::NEVER);
        let puzzle = |level, solved| {
            let filled = Filled { region_of: Vec::new(), solution: Vec::new() };
            search.puzzle(Grade { level, solved, hard_steps: 0 }, filled, Vec::new())
        };
        assert!(puzzle(Level::Medium, true).is_some());
        assert_eq!(puzzle(Level::Expert, false), None);
        assert_eq!(puzzle(Level::Hard, true), None);
    }
}
