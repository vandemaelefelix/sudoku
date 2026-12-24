//! Carves a full solution, one given at a time. It gives the answer of a solve of the whole board for every
//! removal, but it solves again only the part that rested on the removed given.
//!
//! It can stop when it finds the removed digit. The board before the removal is solvable, and no technique loses
//! a deduction when more digits are ruled out. So the limit solves the new board exactly when it finds that digit.

mod board;
mod rules;
mod trial;

use crate::topology::{is_open, Layout};
use crate::Level;
use board::{bit_of_fact, cell_of_fact, Board};
use trial::Trials;

/// The answer to one removal.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Removal {
    pub removed: bool,
    /// A lower bound of the level of the new board. It is `Easy` when `removed` is false.
    pub needed: Level,
}

#[derive(Clone)]
pub struct Carver<'a> {
    board: Board<'a>,
    trials: Trials,
    given: Vec<bool>,
    limit: Level,
    budget: u64,
}

impl<'a> Carver<'a> {
    /// The carver starts with every cell as a given. `solution` must be valid for the layout. The function does
    /// not check it.
    pub fn new(layout: &'a Layout, solution: &'a [u8], limit: Level) -> Self {
        Carver {
            board: Board::new(layout, solution),
            trials: Trials::new(layout.cells()),
            given: vec![true; layout.cells()],
            limit,
            budget: u64::MAX,
        }
    }

    /// A removal that passes this value of `work` is refused, so that one removal cannot take too long.
    pub fn set_budget(&mut self, budget: u64) {
        self.budget = budget;
    }

    /// Goes back to `before`, a clone of this carver. The work and the budget stay as they are. A clone costs far less
    /// time than the removals that the way back needs on a large grid.
    pub(crate) fn reset(&mut self, before: &Self) {
        let (board_work, trial_work, budget) = (self.board.work, self.trials.work, self.budget);
        self.clone_from(before);
        (self.board.work, self.trials.work, self.budget) = (board_work, trial_work, budget);
    }

    #[cfg(test)]
    pub(crate) fn budget(&self) -> u64 {
        self.budget
    }

    /// Removes the given when the techniques up to the limit still solve the board. Else the board stays as it was.
    pub fn remove(&mut self, cell: usize) -> Removal {
        let refused = Removal { removed: false, needed: Level::Easy };
        if !self.given[cell] {
            return refused;
        }
        self.board.work += 1;
        let layout = self.board.layout;
        let facts = self.board.dependent_facts(cell);
        let previous = self.board.reasons(&facts);
        let mut cells = Vec::new();
        let mut listed = vec![false; layout.cells()];
        for &fact in &facts {
            let open = cell_of_fact(fact);
            self.board.cands[open] |= bit_of_fact(fact);
            if !listed[open] {
                listed[open] = true;
                cells.push(open);
            }
        }
        for &open in &cells {
            self.board.mark_changed(open);
            self.board.touch_cell(open);
            for &peer in &layout.peers[open] {
                self.board.touch_cell(peer);
            }
        }

        let solved = self.close(cell, &cells);
        self.board.clear_queues();

        // The board goes back to every cell solved. A fact that the closure did not reach keeps its old reason,
        // which is still valid: its premises do not rest on the removed given any more.
        self.board.solve_again(&facts, previous, solved.is_some());

        let Some(needed) = solved else { return refused };
        self.given[cell] = false;
        Removal { removed: true, needed }
    }

    /// Applies the easiest rule first, up to the limit, until the target has one digit left. It gives the hardest
    /// level that it used, or `None` when the rules do not find the digit within the budget.
    fn close(&mut self, target: usize, open: &[usize]) -> Option<Level> {
        let mut needed = Level::Easy;
        loop {
            if rules::singles(&mut self.board, target) {
                debug_assert!(!is_open(self.board.cands[target]));
                return Some(needed);
            }
            if self.work() >= self.budget {
                return None;
            }
            if self.limit >= Level::Medium && rules::shared_neighbours(&mut self.board) {
                needed = needed.max(Level::Medium);
            } else if self.limit >= Level::Hard && rules::subsets(&mut self.board) {
                needed = needed.max(Level::Hard);
            } else if self.limit >= Level::Expert && self.trials.run(&mut self.board, open, self.budget) {
                needed = Level::Expert;
            } else {
                return None;
            }
        }
    }

    /// Gives the cell its solution digit again.
    pub fn restore(&mut self, cell: usize) {
        self.given[cell] = true;
        self.board.set_given(cell);
    }

    /// The solution digit of each given, and 0 for each other cell.
    pub fn givens(&self) -> Vec<u8> {
        self.given.iter().zip(self.board.solution).map(|(&given, &digit)| if given { digit } else { 0 }).collect()
    }

    /// One unit for each removal, each deduction and each trial.
    pub fn work(&self) -> u64 {
        self.board.work + self.trials.work
    }
}
