//! The solved board with the reason of every ruled-out digit.

use std::rc::Rc;

use crate::topology::{bits, Layout};

/// The highest digit. A fact says that one digit is ruled out in one cell.
const DIGITS: usize = 9;

pub(super) fn fact_of(cell: usize, bit: u16) -> usize {
    cell * DIGITS + bit.trailing_zeros() as usize
}

pub(super) fn cell_of_fact(fact: usize) -> usize {
    fact / DIGITS
}

pub(super) fn bit_of_fact(fact: usize) -> u16 {
    1 << (fact % DIGITS)
}

/// The number of facts of a grid.
pub(super) fn fact_count(cells: usize) -> usize {
    cells * DIGITS
}

/// Appends the facts of the cell for the digits of the mask.
pub(super) fn add_facts(cell: usize, mask: u16, out: &mut Vec<usize>) {
    out.extend(bits(mask).map(|bit| fact_of(cell, bit)));
}

/// One deduction: the conclusions hold as long as all premises hold. Both are fact numbers.
pub(super) struct Step {
    pub(super) premises: Vec<usize>,
    pub(super) conclusions: Vec<usize>,
}

/// Cells or regions that a rule must look at again. Each one is in the queue at most once.
#[derive(Clone)]
pub(super) struct Queue {
    items: Vec<usize>,
    queued: Vec<bool>,
}

impl Queue {
    fn new(length: usize) -> Self {
        Queue { items: Vec::new(), queued: vec![false; length] }
    }

    fn push(&mut self, item: usize) {
        if !self.queued[item] {
            self.queued[item] = true;
            self.items.push(item);
        }
    }

    pub(super) fn pop(&mut self) -> Option<usize> {
        let item = self.items.pop()?;
        self.queued[item] = false;
        Some(item)
    }
}

#[derive(Clone)]
pub(super) struct Board<'a> {
    pub(super) layout: &'a Layout,
    pub(super) solution: &'a [u8],
    /// The digits that are still possible in each cell.
    pub(super) cands: Vec<u16>,
    /// The step that rules out each fact. Its premises never depend on the fact itself.
    reason: Vec<Option<Rc<Step>>>,
    /// The steps that use each fact as a premise.
    dependents: Vec<Vec<Rc<Step>>>,
    pub(super) naked_cells: Queue,
    pub(super) hidden_regions: Queue,
    pub(super) shared_regions: Queue,
    pub(super) subset_regions: Queue,
    /// The clock value of the last change in or next to each cell. Trial and error uses it to skip old trials.
    pub(super) changed_at: Vec<u64>,
    pub(super) clock: u64,
    /// The deductions so far.
    pub(super) work: u64,
}

impl<'a> Board<'a> {
    /// The board with every cell as a given.
    pub(super) fn new(layout: &'a Layout, solution: &'a [u8]) -> Self {
        let cells = layout.cells();
        let regions = layout.regions.len();
        let mut board = Board {
            layout,
            solution,
            cands: solution.iter().map(|&digit| 1 << (digit - 1)).collect(),
            reason: vec![None; fact_count(cells)],
            dependents: std::iter::repeat_with(Vec::new).take(fact_count(cells)).collect(),
            naked_cells: Queue::new(cells),
            hidden_regions: Queue::new(regions),
            shared_regions: Queue::new(regions),
            subset_regions: Queue::new(regions),
            changed_at: vec![0; cells],
            clock: 0,
            work: 0,
        };
        for cell in 0..cells {
            board.set_given(cell);
        }
        board
    }

    /// The digits that are ruled out in the cell.
    pub(super) fn ruled(&self, cell: usize) -> u16 {
        self.layout.full[cell] & !self.cands[cell]
    }

    pub(super) fn touch_region(&mut self, region: usize) {
        self.hidden_regions.push(region);
        self.shared_regions.push(region);
        self.subset_regions.push(region);
    }

    pub(super) fn touch_cell(&mut self, cell: usize) {
        self.naked_cells.push(cell);
        self.touch_region(self.layout.region_of[cell]);
    }

    pub(super) fn clear_queues(&mut self) {
        for queue in
            [&mut self.naked_cells, &mut self.hidden_regions, &mut self.shared_regions, &mut self.subset_regions]
        {
            while queue.pop().is_some() {}
        }
    }

    pub(super) fn mark_changed(&mut self, cell: usize) {
        self.clock += 1;
        self.changed_at[cell] = self.clock;
        for &peer in &self.layout.peers[cell] {
            self.changed_at[peer] = self.clock;
        }
    }

    /// Rules out the conclusions, which must still be possible, and records why.
    pub(super) fn derive(&mut self, step: Step) {
        self.work += 1;
        let step = Rc::new(step);
        for &fact in &step.conclusions {
            let cell = cell_of_fact(fact);
            self.cands[cell] &= !bit_of_fact(fact);
            self.reason[fact] = Some(Rc::clone(&step));
            self.touch_cell(cell);
            self.mark_changed(cell);
        }
        for &fact in &step.premises {
            self.dependents[fact].push(Rc::clone(&step));
        }
    }

    /// Makes the solution digit of the cell a given: every other digit is ruled out without a premise.
    pub(super) fn set_given(&mut self, cell: usize) {
        let mut conclusions = Vec::new();
        add_facts(cell, self.layout.full[cell] & !(1 << (self.solution[cell] - 1)), &mut conclusions);
        let step = Rc::new(Step { premises: Vec::new(), conclusions });
        for &fact in &step.conclusions {
            self.reason[fact] = Some(Rc::clone(&step));
        }
    }

    /// The facts of the given of the cell, and every fact whose reason rests on one of them. These are the facts
    /// that can become possible again when the given goes.
    pub(super) fn dependent_facts(&mut self, cell: usize) -> Vec<usize> {
        let mut facts = Vec::new();
        add_facts(cell, self.ruled(cell), &mut facts);
        let mut found = vec![false; self.reason.len()];
        for &fact in &facts {
            found[fact] = true;
        }
        let mut next = 0;
        // The list grows while the loop runs.
        while next < facts.len() {
            let reason = &self.reason;
            // A step that is the reason of no fact is dead. It leaves the list.
            self.dependents[facts[next]].retain(|step| {
                let mut used = false;
                for &conclusion in &step.conclusions {
                    if !matches!(&reason[conclusion], Some(current) if Rc::ptr_eq(current, step)) {
                        continue;
                    }
                    used = true;
                    if !found[conclusion] {
                        found[conclusion] = true;
                        facts.push(conclusion);
                    }
                }
                used
            });
            next += 1;
        }
        facts
    }

    pub(super) fn reasons(&self, facts: &[usize]) -> Vec<Option<Rc<Step>>> {
        facts.iter().map(|&fact| self.reason[fact].clone()).collect()
    }

    /// Rules the facts out again after a removal. A fact that a successful closure derived keeps its new reason.
    pub(super) fn solve_again(&mut self, facts: &[usize], previous: Vec<Option<Rc<Step>>>, solved: bool) {
        for (&fact, reason) in facts.iter().zip(previous) {
            let (cell, bit) = (cell_of_fact(fact), bit_of_fact(fact));
            if solved && self.cands[cell] & bit == 0 {
                continue;
            }
            self.reason[fact] = reason;
            self.cands[cell] &= !bit;
        }
    }
}

#[cfg(test)]
impl Board<'_> {
    pub(super) fn premises_of(&self, fact: usize) -> &[usize] {
        &self.reason[fact].as_ref().expect("a reason").premises
    }
}
