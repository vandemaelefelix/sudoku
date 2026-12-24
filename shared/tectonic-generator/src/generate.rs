//! The search for one puzzle: a layout, a carve to the level and an adjustment of the hard steps. The rules come
//! from ADR-036 and step 3 of `docs/research/2026-12-23-tectonic-generator-performance/report.md`.

use crate::carver::Carver;
use crate::grade::{grade, Grade};
use crate::grid::Grid;
use crate::layout::{self, Filled};
use crate::ranges::step_range;
use crate::rng::Rng;
use crate::topology::Layout;
use crate::Level;

pub const MAX_ATTEMPTS: u32 = 200;

/// The units of all stages together that one puzzle may cost.
pub const WORK_LIMIT: u64 = u64::MAX;

/// The most patches that one Hard or Expert carve carves again before it gives up its level.
const PATCH_LIMIT: u32 = 100;

/// A patch is a square of 7 x 7 cells. The grid edge cuts it off. With 5 x 5 cells, fewer than two of three Hard
/// puzzles of 8 x 7 with region size 9 came into their range. With region size 4, 5 x 5 cells hit Hard less often at
/// 8 x 8: 79 against 100 of 192 puzzles.
const PATCH_REACH: usize = 3;

/// The most changes that may move the hard steps of one puzzle into the range.
const ADJUST_LIMIT: u32 = 100;

/// One part in this many of the work limit stays free for the grade, which the limit does not stop.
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
    /// The units of the whole search, not only of this puzzle.
    pub work: u64,
}

/// The puzzle for a request. The same request gives the same puzzle on every target. `None` for rows or columns
/// outside 2 to 25, a maximum region size outside 4 to 9 (from 5 over 64 cells), or when no layout is found.
pub fn generate(request: Request) -> Option<Puzzle> {
    generate_with_limit(request, WORK_LIMIT, MAX_ATTEMPTS)
}

/// As `generate`. The work limit stops the search for a better puzzle. The first complete puzzle always finishes.
pub fn generate_with_limit(request: Request, work_limit: u64, max_attempts: u32) -> Option<Puzzle> {
    Search::new(request, work_limit, true)?.run(max_attempts)
}

/// The first puzzle of the level, without the adjustment. It measures the ranges, which the adjustment aims at.
pub fn generate_unadjusted(request: Request) -> Option<Puzzle> {
    Search::new(request, WORK_LIMIT, false)?.run(MAX_ATTEMPTS)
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

struct Search {
    request: Request,
    grid: Grid,
    rng: Rng,
    /// The units of the finished stages. A live carver counts its own.
    work: u64,
    work_limit: u64,
    /// Set after the first complete puzzle. That one has no budget for its first pass.
    found: bool,
    adjust: bool,
}

/// One carved layout and the carver that holds its givens.
struct Attempt<'a> {
    layout: &'a Layout,
    carver: Carver<'a>,
}

impl Search {
    fn new(request: Request, work_limit: u64, adjust: bool) -> Option<Self> {
        let Request { seed, rows, cols, max_region_size, .. } = request;
        layout::is_allowed(rows, cols, max_region_size).then(|| Search {
            request,
            grid: Grid::new(rows as usize, cols as usize),
            rng: Rng::new(seed),
            work: 0,
            work_limit,
            found: false,
            adjust,
        })
    }

    fn run(mut self, max_attempts: u32) -> Option<Puzzle> {
        let mut best: Option<Puzzle> = None;
        for _ in 0..max_attempts.max(1) {
            if best.is_some() && self.work >= self.work_limit {
                break;
            }
            let Some(filled) = self.fill() else { continue };
            let Some(puzzle) = self.attempt(filled) else { continue };
            self.found = true;
            let rank = |puzzle: &Puzzle| fallback_rank(puzzle.level, self.request.level);
            if puzzle.level == self.request.level {
                best = Some(puzzle);
                break;
            }
            if best.as_ref().is_none_or(|kept| rank(&puzzle) < rank(kept)) {
                best = Some(puzzle);
            }
        }
        best.map(|puzzle| Puzzle { work: self.work, ..puzzle })
    }

    fn fill(&mut self) -> Option<Filled> {
        let max = self.request.max_region_size as usize;
        (0..layout::LAYOUT_TRIES).find_map(|_| layout::build(&self.grid, max, &mut self.rng, &mut self.work))
    }

    fn attempt(&mut self, filled: Filled) -> Option<Puzzle> {
        let Request { rows, cols, level, max_region_size, .. } = self.request;
        let layout = Layout::new(rows, cols, &filled.region_of);
        let mut attempt = Attempt { layout: &layout, carver: Carver::new(&layout, &filled.solution, level) };
        self.carve(&mut attempt);
        let mut graded = self.grade(&attempt);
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
        self.work_limit - self.work_limit / GRADE_SHARE
    }

    /// Gives the carver the work that is left.
    fn limit_carver(&self, attempt: &mut Attempt) {
        attempt.carver.set_budget(self.carve_limit().saturating_sub(self.work));
    }

    fn spent(&self, attempt: &Attempt) -> bool {
        self.work + attempt.carver.work() >= self.carve_limit()
    }

    fn grade(&mut self, attempt: &Attempt) -> Grade {
        grade(attempt.layout, &attempt.carver.givens(), &mut self.work)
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
        if self.found {
            self.limit_carver(attempt);
        }
        let mut reached = self.remove_all(attempt, (0..self.grid.cells()).collect());
        self.limit_carver(attempt);
        if self.request.level < Level::Hard {
            return;
        }
        let first_pass = attempt.carver.givens();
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
        if !reached && self.spent(attempt) {
            self.undo(attempt, &first_pass);
        }
    }

    /// Goes back to the givens of `before`. The budget does not stop this.
    fn undo(&self, attempt: &mut Attempt, before: &[u8]) {
        attempt.carver.set_budget(u64::MAX);
        revert(&mut attempt.carver, before);
        self.limit_carver(attempt);
    }

    /// Too many hard steps: a few givens come back. Too few: a patch is carved again. Only a change that keeps the
    /// level and comes nearer to the range stays, so that no given comes back without a gain.
    fn tune(&mut self, attempt: &mut Attempt, range: (u32, u32), mut graded: Grade) -> Grade {
        let cells = self.grid.cells() as u64;
        // In steps times 10 000, so that the range needs no floats.
        let (low, high) = (u64::from(range.0) * cells, u64::from(range.1) * cells);
        let distance = |grade: Grade| {
            let steps = u64::from(grade.hard_steps) * 10_000;
            low.saturating_sub(steps).max(steps.saturating_sub(high))
        };
        for _ in 0..ADJUST_LIMIT {
            if distance(graded) == 0 || self.spent(attempt) {
                break;
            }
            // The grades since the last patch count against the budget too.
            self.limit_carver(attempt);
            let before = attempt.carver.givens();
            if u64::from(graded.hard_steps) * 10_000 > high {
                let mut hidden: Vec<usize> = (0..before.len()).filter(|&cell| before[cell] == 0).collect();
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
            let changed = self.grade(attempt);
            if changed.level == self.request.level && distance(changed) < distance(graded) {
                graded = changed;
            } else {
                self.undo(attempt, &before);
            }
        }
        graded
    }
}

/// Goes back to the givens of `before`. The old board was solvable, and more givens keep it solvable, so no
/// removal on the way back can fail.
fn revert(carver: &mut Carver, before: &[u8]) {
    let now = carver.givens();
    for (cell, _) in before.iter().enumerate().filter(|&(cell, &digit)| digit != 0 && now[cell] == 0) {
        carver.restore(cell);
    }
    for (cell, _) in before.iter().enumerate().filter(|&(cell, &digit)| digit == 0 && now[cell] != 0) {
        let removed = carver.remove(cell).removed;
        debug_assert!(removed);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    impl Search {
        /// Before the first complete puzzle, the first pass has no budget.
        pub(super) fn assert_current_budget(&self, attempt: &Attempt) {
            let budget = attempt.carver.budget();
            let left = self.carve_limit().saturating_sub(self.work);
            assert!(budget == left || (budget == u64::MAX && !self.found), "budget {budget}, left {left}");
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

    #[test]
    fn a_grade_above_the_level_or_without_a_solution_gives_no_puzzle() {
        let search = Search::new(request(Level::Medium), WORK_LIMIT, true).unwrap();
        let puzzle = |level, solved| {
            let filled = Filled { region_of: Vec::new(), solution: Vec::new() };
            search.puzzle(Grade { level, solved, hard_steps: 0 }, filled, Vec::new())
        };
        assert!(puzzle(Level::Medium, true).is_some());
        assert_eq!(puzzle(Level::Expert, false), None);
        assert_eq!(puzzle(Level::Hard, true), None);
    }
}
