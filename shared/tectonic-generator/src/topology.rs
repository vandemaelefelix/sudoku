//! The cells, regions and peers of one layout, for the carver and the grader.

use crate::grid::Grid;

/// Cells are numbered row by row: `cell = row * cols + col`.
pub struct Layout {
    pub(crate) region_of: Vec<usize>,
    /// The cells of each region, in ascending order.
    pub(crate) regions: Vec<Vec<usize>>,
    /// The cells that must hold another digit: the touching cells, then the rest of the region.
    pub(crate) peers: Vec<Vec<usize>>,
    /// All digits of each cell as a mask: bit `d - 1` is the digit `d`.
    pub(crate) full: Vec<u16>,
}

impl Layout {
    /// `region_of` must be a layout that `check_layout` accepts: ids from 0 without a gap, at most 9 cells each.
    /// The function does not check it.
    pub fn new(rows: u32, cols: u32, region_of: &[u32]) -> Self {
        let grid = Grid::new(rows as usize, cols as usize);
        let region_of: Vec<usize> = region_of.iter().map(|&id| id as usize).collect();
        let mut regions = vec![Vec::new(); region_of.iter().max().map_or(0, |&id| id + 1)];
        for (cell, &id) in region_of.iter().enumerate() {
            regions[id].push(cell);
        }
        let peers = (0..grid.cells())
            .map(|cell| {
                let mut peers = grid.touching.of(cell).to_vec();
                for &mate in &regions[region_of[cell]] {
                    if mate != cell && !peers.contains(&mate) {
                        peers.push(mate);
                    }
                }
                peers
            })
            .collect();
        let full = region_of.iter().map(|&id| (1 << regions[id].len()) - 1).collect();
        Layout { region_of, regions, peers, full }
    }

    pub(crate) fn cells(&self) -> usize {
        self.region_of.len()
    }
}

/// The single-digit masks of a mask, from the lowest digit up.
pub(crate) fn bits(mut mask: u16) -> impl Iterator<Item = u16> {
    std::iter::from_fn(move || {
        let bit = mask & mask.wrapping_neg();
        mask ^= bit;
        (bit != 0).then_some(bit)
    })
}

pub(crate) fn is_open(mask: u16) -> bool {
    mask & mask.wrapping_sub(1) != 0
}

/// The digits that one cell or more of the region can take, and two cells or more.
pub(crate) fn tally(cells: &[usize], mask_of: impl Fn(usize) -> u16) -> (u16, u16) {
    cells.iter().fold((0, 0), |(once, twice), &cell| (once | mask_of(cell), twice | (once & mask_of(cell))))
}
