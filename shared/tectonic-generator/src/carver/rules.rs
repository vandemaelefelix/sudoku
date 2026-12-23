//! The rules of `techniques.ts`, without trial and error. Each one records its premises.

use super::board::{add_facts, fact_of, Board, Step};
use crate::topology::{bits, is_open, tally};

fn naked_single(board: &mut Board, cell: usize) {
    let bit = board.cands[cell];
    if is_open(bit) {
        return;
    }
    let conclusions: Vec<usize> = board.layout.peers[cell]
        .iter()
        .filter(|&&peer| board.cands[peer] & bit != 0)
        .map(|&peer| fact_of(peer, bit))
        .collect();
    if conclusions.is_empty() {
        return;
    }
    let mut premises = Vec::new();
    add_facts(cell, board.ruled(cell), &mut premises);
    board.derive(Step { premises, conclusions });
}

fn hidden_singles(board: &mut Board, region: usize) {
    let layout = board.layout;
    let cells = &layout.regions[region];
    let (once, twice) = tally(cells, |cell| board.cands[cell]);
    for bit in bits(once & !twice) {
        let Some(&cell) = cells.iter().find(|&&cell| board.cands[cell] & bit != 0) else { continue };
        if board.cands[cell] == bit {
            continue;
        }
        let premises = cells.iter().filter(|&&other| other != cell).map(|&other| fact_of(other, bit)).collect();
        let mut conclusions = Vec::new();
        add_facts(cell, board.cands[cell] & !bit, &mut conclusions);
        board.derive(Step { premises, conclusions });
    }
}

/// Naked and hidden singles until the queues are empty. True as soon as the target has one digit left.
pub(super) fn singles(board: &mut Board, target: usize) -> bool {
    loop {
        if !is_open(board.cands[target]) {
            return true;
        }
        if let Some(cell) = board.naked_cells.pop() {
            naked_single(board, cell);
            continue;
        }
        let Some(region) = board.hidden_regions.pop() else { return false };
        hidden_singles(board, region);
    }
}

fn shared_neighbour(board: &mut Board, region: usize) -> bool {
    let layout = board.layout;
    let cells = &layout.regions[region];
    let open = cells.iter().map(|&cell| board.cands[cell]).filter(|&mask| is_open(mask));
    let free = open.fold(0, |all, mask| all | mask);
    let mut found = false;
    for bit in bits(free) {
        let holders: Vec<usize> = cells.iter().copied().filter(|&cell| board.cands[cell] & bit != 0).collect();
        if holders.len() < 2 {
            continue;
        }
        let conclusions: Vec<usize> = layout.peers[holders[0]]
            .iter()
            .filter(|&&other| {
                board.cands[other] & bit != 0 && holders.iter().all(|&holder| layout.peers[holder].contains(&other))
            })
            .map(|&other| fact_of(other, bit))
            .collect();
        if conclusions.is_empty() {
            continue;
        }
        let premises =
            cells.iter().filter(|&&cell| board.cands[cell] & bit == 0).map(|&cell| fact_of(cell, bit)).collect();
        board.derive(Step { premises, conclusions });
        found = true;
    }
    found
}

/// Calls `visit` with each set of two or three items, until it returns true.
fn some_set<T: Copy>(items: &[T], mut visit: impl FnMut(&[T]) -> bool) -> bool {
    for a in 0..items.len() {
        for b in a + 1..items.len() {
            if visit(&[items[a], items[b]]) {
                return true;
            }
            for c in b + 1..items.len() {
                if visit(&[items[a], items[b], items[c]]) {
                    return true;
                }
            }
        }
    }
    false
}

/// Cells that hold as many digits as there are cells. The other open cells lose those digits.
fn naked_subset(board: &mut Board, open: &[usize], set: &[usize]) -> bool {
    if open.len() <= set.len() {
        return false;
    }
    let union = set.iter().fold(0, |mask, &cell| mask | board.cands[cell]);
    if union.count_ones() as usize != set.len() {
        return false;
    }
    let mut conclusions = Vec::new();
    for &cell in open.iter().filter(|&cell| !set.contains(cell)) {
        add_facts(cell, board.cands[cell] & union, &mut conclusions);
    }
    if conclusions.is_empty() {
        return false;
    }
    let mut premises = Vec::new();
    for &cell in set {
        add_facts(cell, board.ruled(cell), &mut premises);
    }
    board.derive(Step { premises, conclusions });
    true
}

/// Digits that fit in as many cells as there are digits. Those cells lose every other digit.
fn hidden_subset(board: &mut Board, cells: &[usize], open: &[usize], set: &[u16]) -> bool {
    if open.len() <= set.len() {
        return false;
    }
    let mask = set.iter().fold(0, |mask, &bit| mask | bit);
    let holders: Vec<usize> = open.iter().copied().filter(|&cell| board.cands[cell] & mask != 0).collect();
    if holders.len() != set.len() {
        return false;
    }
    let mut conclusions = Vec::new();
    for &cell in &holders {
        add_facts(cell, board.cands[cell] & !mask, &mut conclusions);
    }
    if conclusions.is_empty() {
        return false;
    }
    let mut premises = Vec::new();
    for &cell in cells.iter().filter(|&cell| !holders.contains(cell)) {
        add_facts(cell, mask & board.layout.full[cell], &mut premises);
    }
    board.derive(Step { premises, conclusions });
    true
}

/// Naked or hidden subsets. It stops at the first one that rules out a digit.
fn subset(board: &mut Board, region: usize) -> bool {
    let layout = board.layout;
    let cells = &layout.regions[region];
    let open: Vec<usize> = cells.iter().copied().filter(|&cell| is_open(board.cands[cell])).collect();
    if open.len() < 3 {
        return false;
    }
    if some_set(&open, |set| naked_subset(board, &open, set)) {
        return true;
    }
    let free: Vec<u16> = bits(open.iter().fold(0, |mask, &cell| mask | board.cands[cell])).collect();
    some_set(&free, |set| hidden_subset(board, cells, &open, set))
}

/// True when a queued region gives a shared neighbour.
pub(super) fn shared_neighbours(board: &mut Board) -> bool {
    while let Some(region) = board.shared_regions.pop() {
        if shared_neighbour(board, region) {
            return true;
        }
    }
    false
}

/// True when a queued region gives a subset.
pub(super) fn subsets(board: &mut Board) -> bool {
    while let Some(region) = board.subset_regions.pop() {
        if subset(board, region) {
            // The region can hold one more subset.
            board.touch_region(region);
            return true;
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::{fact_of, subsets, Board};
    use crate::topology::Layout;

    // The differential test almost never meets a hidden subset that matters, so its premises have their own test.
    #[test]
    fn a_hidden_subset_rests_on_the_cells_that_cannot_hold_its_digits() {
        let layout = Layout::new(1, 7, &[0; 7]);
        let solution = [1, 2, 3, 4, 5, 6, 7];
        let mut board = Board::new(&layout, &solution);
        board.cands = vec![0x7f, 0x7f, 0x7c, 0x7c, 0x7c, 0x7c, 0x7c];
        board.touch_region(0);

        assert!(subsets(&mut board));

        assert_eq!(board.cands, [0x03, 0x03, 0x7c, 0x7c, 0x7c, 0x7c, 0x7c]);
        let premises: Vec<usize> = (2..7).flat_map(|cell| [fact_of(cell, 1), fact_of(cell, 2)]).collect();
        assert_eq!(board.premises_of(fact_of(0, 0b100)), premises);
    }
}
