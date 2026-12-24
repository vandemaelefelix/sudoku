//! Trial and error: a digit that leads to a contradiction after the singles is ruled out.

use super::board::{add_facts, bit_of_fact, cell_of_fact, fact_count, fact_of, Board, Step};
use crate::stop::Stop;
use crate::topology::{bits, is_open, tally};

/// Why a trial ruled out a fact.
#[derive(Clone, Copy)]
enum Cause {
    /// The trial did not rule it out: the fact held before.
    None,
    Assumption,
    NakedSingle {
        cell: usize,
    },
    HiddenSingle {
        region: usize,
        cell: usize,
        bit: u16,
    },
}

/// A trial without a contradiction. It stays true until a cell that it changed, or a neighbour, changes.
#[derive(Clone)]
struct Failed {
    at: u64,
    cells: Vec<usize>,
}

#[derive(Clone)]
pub(super) struct Trials {
    failed: Vec<Option<Failed>>,
    /// The causes of the present trial, and the facts that have one.
    cause: Vec<Cause>,
    caused: Vec<usize>,
    /// The trials so far.
    pub(super) work: u64,
}

/// The state of one trial.
struct Run {
    changed: Vec<usize>,
    cells: Vec<usize>,
    regions: Vec<usize>,
}

impl Trials {
    pub(super) fn new(cells: usize) -> Self {
        Trials {
            failed: std::iter::repeat_with(|| None).take(fact_count(cells)).collect(),
            cause: vec![Cause::None; fact_count(cells)],
            caused: Vec::new(),
            work: 0,
        }
    }

    /// True when a digit of one of the cells leads to a contradiction. It stops when the carver must.
    pub(super) fn run(&mut self, board: &mut Board, cells: &[usize], stop: Stop) -> bool {
        for &cell in cells {
            let mask = board.cands[cell];
            if !is_open(mask) {
                continue;
            }
            for bit in bits(mask) {
                if stop.hit(board.work + self.work) {
                    return false;
                }
                if self.trial(board, cell, bit) {
                    return true;
                }
            }
        }
        false
    }

    fn rule(&mut self, board: &mut Board, run: &mut Run, cell: usize, mask: u16, cause: Cause) {
        for bit in bits(mask) {
            let fact = fact_of(cell, bit);
            self.cause[fact] = cause;
            self.caused.push(fact);
        }
        board.cands[cell] &= !mask;
        run.changed.push(cell);
        run.cells.push(cell);
        run.regions.push(board.layout.region_of[cell]);
    }

    /// Puts the digit in the cell and runs the singles. A contradiction rules the digit out. The premises are the
    /// facts that the contradiction rests on, so a later removal retracts the step only when it must.
    fn trial(&mut self, board: &mut Board, start: usize, start_bit: u16) -> bool {
        let conclusion = fact_of(start, start_bit);
        if let Some(failed) = &self.failed[conclusion] {
            if failed.cells.iter().all(|&cell| board.changed_at[cell] <= failed.at) {
                return false;
            }
        }
        self.work += 1;
        let mut run = Run { changed: Vec::new(), cells: Vec::new(), regions: Vec::new() };
        let contradiction = self.propagate(board, &mut run, start, start_bit);
        // The trace reads the candidates of the trial, so it comes before the undo.
        let premises = contradiction.map(|facts| self.trace(board, start, facts));
        for fact in self.caused.drain(..) {
            board.cands[cell_of_fact(fact)] |= bit_of_fact(fact);
            self.cause[fact] = Cause::None;
        }
        let Some(premises) = premises else {
            self.failed[conclusion] = Some(Failed { at: board.clock, cells: run.changed });
            return false;
        };
        board.derive(Step { premises, conclusions: vec![conclusion] });
        true
    }

    /// The facts that empty a cell or leave a digit of a region without a cell.
    fn propagate(&mut self, board: &mut Board, run: &mut Run, start: usize, start_bit: u16) -> Option<Vec<usize>> {
        let layout = board.layout;
        self.rule(board, run, start, board.cands[start] & !start_bit, Cause::Assumption);
        loop {
            if let Some(cell) = run.cells.pop() {
                let bit = board.cands[cell];
                if is_open(bit) {
                    continue;
                }
                for &peer in &layout.peers[cell] {
                    if board.cands[peer] & bit == 0 {
                        continue;
                    }
                    self.rule(board, run, peer, bit, Cause::NakedSingle { cell });
                    if board.cands[peer] == 0 {
                        let mut empty = Vec::new();
                        add_facts(peer, board.ruled(peer), &mut empty);
                        return Some(empty);
                    }
                }
                continue;
            }
            let region = run.regions.pop()?;
            let members = &layout.regions[region];
            let (once, twice) = tally(members, |cell| board.cands[cell]);
            let missing = ((1 << members.len()) - 1) & !once;
            if let Some(bit) = bits(missing).next() {
                return Some(members.iter().map(|&cell| fact_of(cell, bit)).collect());
            }
            for bit in bits(once & !twice) {
                if let Some(&cell) = members.iter().find(|&&cell| board.cands[cell] & bit != 0) {
                    if board.cands[cell] != bit {
                        let cause = Cause::HiddenSingle { region, cell, bit };
                        self.rule(board, run, cell, board.cands[cell] & !bit, cause);
                    }
                }
            }
        }
    }

    /// Follows the causes back to the facts that held before the trial.
    fn trace(&self, board: &Board, start: usize, mut todo: Vec<usize>) -> Vec<usize> {
        let layout = board.layout;
        let mut premises = Vec::new();
        let mut seen = vec![false; self.cause.len()];
        while let Some(fact) = todo.pop() {
            // The assumption itself explains every fact of the start cell.
            if std::mem::replace(&mut seen[fact], true) || cell_of_fact(fact) == start {
                continue;
            }
            match self.cause[fact] {
                Cause::None => premises.push(fact),
                // The start cell is single by assumption, so it needs no premise.
                Cause::NakedSingle { cell } if cell != start => {
                    add_facts(cell, layout.full[cell] & !bit_of_fact(fact), &mut todo);
                }
                Cause::HiddenSingle { region, cell, bit } => {
                    let others = layout.regions[region].iter().filter(|&&other| other != cell);
                    todo.extend(others.map(|&other| fact_of(other, bit)));
                }
                Cause::NakedSingle { .. } | Cause::Assumption => {}
            }
        }
        premises
    }
}
