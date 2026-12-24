//! Cuts a grid into regions that already hold a valid solution. The method and its weights come from step 2 of
//! `docs/research/2026-12-23-tectonic-generator-performance/report.md`.

use crate::grid::Grid;
use crate::rng::Rng;
use crate::stop::Stop;

const MAX_REGION_SIZE: usize = 9;
const NO_REGION: usize = usize::MAX;

/// The layouts that may fail before a seed gives none. A layout fails when the repair budget runs out, or when
/// it has no region of the maximum size.
pub(crate) const LAYOUT_TRIES: u32 = 20;

/// The sizes and growth orders that one region may try.
const REGION_TRIES: u32 = 14;

/// The repair steps for each cell of the grid.
const STEPS_PER_CELL: usize = 30;

/// Up to this maximum region size, the fill compares regions and returns to its best state.
const HARD_FILL_MAX: usize = 5;

/// A region layout with its solution.
#[derive(Debug, PartialEq, Eq)]
pub struct Filled {
    /// The region id of each cell. The ids run from 0 in the order of the first cell of each region.
    pub region_of: Vec<u32>,
    pub solution: Vec<u8>,
}

/// A layout for a seed. `None` for rows or columns outside 2 to 25, or a maximum region size outside 4 to 9
/// (from 5 over 64 cells). It is also `None` when no try succeeds.
pub fn build_layout(rows: u32, cols: u32, max_region_size: u32, seed: u32) -> Option<Filled> {
    if !is_allowed(rows, cols, max_region_size) {
        return None;
    }
    let grid = Grid::new(rows as usize, cols as usize);
    let mut rng = Rng::new(seed);
    let mut work = 0;
    (0..LAYOUT_TRIES).find_map(|_| build(&grid, max_region_size as usize, &mut rng, &mut work, Stop::NEVER))
}

/// Rows and columns from 2 to 25, and a maximum region size from 4 to 9 (from 5 over 64 cells).
pub(crate) fn is_allowed(rows: u32, cols: u32, max_region_size: u32) -> bool {
    let smallest = if u64::from(rows) * u64::from(cols) <= 64 { 4 } else { 5 };
    (2..=25).contains(&rows) && (2..=25).contains(&cols) && (smallest..=9).contains(&max_region_size)
}

/// The region sizes, or `None` when the layout is not valid: an id gap, a region that is not connected or has
/// more than 9 cells, a region without the digits 1 to its size, or two equal digits that touch.
pub fn check_layout(rows: u32, cols: u32, filled: &Filled) -> Option<Vec<usize>> {
    let grid = Grid::new(rows as usize, cols as usize);
    let Filled { region_of, solution } = filled;
    if region_of.len() != grid.cells() || solution.len() != grid.cells() {
        return None;
    }
    // Before `id + 1`, which overflows on a 32-bit target.
    if region_of.iter().any(|&id| id as usize >= grid.cells()) {
        return None;
    }
    let count = region_of.iter().max().map_or(0, |&id| id as usize + 1);
    let mut regions = vec![Vec::new(); count];
    for (cell, &id) in region_of.iter().enumerate() {
        regions[id as usize].push(cell);
    }
    for cells in &regions {
        if cells.is_empty() || cells.len() > MAX_REGION_SIZE {
            return None;
        }
        let mut seen = vec![cells[0]];
        let mut next = 0;
        while next < seen.len() {
            for &other in grid.orthogonal.of(seen[next]) {
                if region_of[other] == region_of[cells[0]] && !seen.contains(&other) {
                    seen.push(other);
                }
            }
            next += 1;
        }
        let mut digits: Vec<u8> = cells.iter().map(|&cell| solution[cell]).collect();
        digits.sort_unstable();
        if seen.len() != cells.len() || !digits.iter().enumerate().all(|(k, &d)| usize::from(d) == k + 1) {
            return None;
        }
    }
    let touching_equals =
        (0..grid.cells()).any(|cell| grid.touching.of(cell).iter().any(|&other| solution[other] == solution[cell]));
    (!touching_equals).then(|| regions.iter().map(Vec::len).collect())
}

/// One layout from the random stream. `None` when the try fails or `stop` ends it. `work` grows by one for each cell
/// that enters a candidate region, each digit that a cell tries and each cell that a return to a saved state scans again.
pub(crate) fn build(grid: &Grid, max: usize, rng: &mut Rng, work: &mut u64, stop: Stop) -> Option<Filled> {
    let (owner, solution) =
        if max == 4 { cut_colouring(grid, rng, work, stop)? } else { Fill::new(grid, max, rng, work).run(stop)? };

    let mut ids = vec![NO_REGION; 1 + owner.iter().max()?];
    let mut sizes = Vec::new();
    let region_of = owner
        .iter()
        .map(|&region| {
            if ids[region] == NO_REGION {
                ids[region] = sizes.len();
                sizes.push(0);
            }
            sizes[ids[region]] += 1;
            ids[region] as u32
        })
        .collect();
    sizes.contains(&max.min(grid.cells())).then_some(Filled { region_of, solution })
}

#[derive(Clone, Copy)]
struct Region {
    cells: [usize; MAX_REGION_SIZE],
    len: usize,
}

impl Region {
    fn new(start: usize) -> Self {
        let mut cells = [0; MAX_REGION_SIZE];
        cells[0] = start;
        Region { cells, len: 1 }
    }

    fn cells(&self) -> &[usize] {
        &self.cells[..self.len]
    }

    fn push(&mut self, cell: usize) {
        self.cells[self.len] = cell;
        self.len += 1;
    }
}

/// The regions so far, that the fill can return to.
struct Saved {
    owner: Vec<usize>,
    value: Vec<u16>,
    regions: Vec<Option<Region>>,
    /// The cell that could not be served in this state.
    spot: usize,
}

/// Grows a region at the free cell with the fewest usable digits. When a cell cannot be served, the regions
/// around it dissolve and fill again.
struct Fill<'a> {
    grid: &'a Grid,
    rng: &'a mut Rng,
    work: &'a mut u64,
    max: usize,
    owner: Vec<usize>,
    /// The bit of the digit of each cell. 0 is no digit.
    value: Vec<u16>,
    regions: Vec<Option<Region>>,
    free: usize,
    /// The free cells that touch a filled cell. Only these are worth a rank.
    edge: Vec<usize>,
    /// The index of each cell in `edge`, or `NO_REGION`.
    place: Vec<usize>,
    /// The rank of each cell in `edge`. The lowest one fills first.
    rank: Vec<usize>,
    /// A cell is done in the present pass when its stamp equals the clock.
    stamp: Vec<u32>,
    clock: u32,
}

impl<'a> Fill<'a> {
    fn new(grid: &'a Grid, max: usize, rng: &'a mut Rng, work: &'a mut u64) -> Self {
        let cells = grid.cells();
        Fill {
            grid,
            rng,
            work,
            max,
            owner: vec![NO_REGION; cells],
            value: vec![0; cells],
            regions: Vec::new(),
            free: cells,
            edge: Vec::new(),
            place: vec![NO_REGION; cells],
            rank: vec![0; cells],
            stamp: vec![0; cells],
            clock: 0,
        }
    }

    /// The region of each cell and its digit.
    fn run(mut self, stop: Stop) -> Option<(Vec<usize>, Vec<u8>)> {
        let total = self.grid.cells();
        // The fewest free cells so far, and the steps and returns since then.
        let (mut best_free, mut since, mut returns) = (total, 0, 0);
        let mut saved: Option<Saved> = None;
        for _ in 0..STEPS_PER_CELL * total {
            if self.free == 0 {
                break;
            }
            if stop.hit(*self.work) {
                return None;
            }
            if self.max <= HARD_FILL_MAX {
                if self.free < best_free {
                    (best_free, since, returns, saved) = (self.free, 0, 0, None);
                } else {
                    since += 1;
                    // More than 30 * (1 + returns / 4) steps without progress.
                    if let Some(state) = saved.as_ref().filter(|_| since * 4 > 30 * (4 + returns)) {
                        returns += 1;
                        since = 0;
                        self.return_to(state, best_free);
                        self.dissolve_square(state.spot, 1 + returns % 4);
                    }
                }
            }
            let start = if self.edge.is_empty() {
                (0..total).filter(|&cell| self.owner[cell] == NO_REGION).map(|cell| self.rank_of(cell)).min()
            } else {
                self.edge.iter().map(|&cell| self.rank[cell]).min()
            }? % total;
            let digits = self.usable(start);
            if digits == 0 || !self.try_region(start, digits.trailing_zeros() as usize + 1) {
                if self.max <= HARD_FILL_MAX && self.free == best_free && saved.is_none() {
                    saved = Some(Saved {
                        owner: self.owner.clone(),
                        value: self.value.clone(),
                        regions: self.regions.clone(),
                        spot: start,
                    });
                }
                self.dissolve_around(start);
            }
        }
        let digit = |&bit: &u16| bit.trailing_zeros() as u8 + 1;
        (self.free == 0).then(|| (self.owner, self.value.iter().map(digit).collect()))
    }

    fn return_to(&mut self, state: &Saved, free: usize) {
        self.owner.clone_from(&state.owner);
        self.value.clone_from(&state.value);
        self.regions.clone_from(&state.regions);
        self.free = free;
        self.clock += 1;
        for cell in 0..self.grid.cells() {
            self.update(cell);
        }
        *self.work += self.grid.cells() as u64;
    }

    fn usable(&self, cell: usize) -> u16 {
        let taken = self.grid.touching.of(cell).iter().fold(0, |taken, &other| taken | self.value[other]);
        ((1 << self.max) - 1) & !taken
    }

    fn exits(&self, cell: usize) -> usize {
        self.grid.orthogonal.of(cell).iter().filter(|&&other| self.owner[other] == NO_REGION).count()
    }

    /// Fewer usable digits first, then fewer ways out, then the lower cell.
    fn rank_of(&self, cell: usize) -> usize {
        (self.usable(cell).count_ones() as usize * 5 + self.exits(cell)) * self.grid.cells() + cell
    }

    fn update(&mut self, cell: usize) {
        if self.stamp[cell] == self.clock {
            return;
        }
        self.stamp[cell] = self.clock;
        let touches =
            self.owner[cell] == NO_REGION && self.grid.touching.of(cell).iter().any(|&other| self.value[other] != 0);
        if touches {
            self.rank[cell] = self.rank_of(cell);
        }
        let at = self.place[cell];
        if touches && at == NO_REGION {
            self.place[cell] = self.edge.len();
            self.edge.push(cell);
        } else if !touches && at != NO_REGION {
            self.edge.swap_remove(at);
            if let Some(&moved) = self.edge.get(at) {
                self.place[moved] = at;
            }
            self.place[cell] = NO_REGION;
        }
    }

    fn refresh(&mut self, region: &Region) {
        let grid = self.grid;
        self.clock += 1;
        for &cell in region.cells() {
            self.update(cell);
            for &other in grid.touching.of(cell) {
                self.update(other);
            }
        }
    }

    fn grow(&mut self, start: usize, size: usize, id: usize) -> Region {
        let grid = self.grid;
        let mut region = Region::new(start);
        self.owner[start] = id;
        *self.work += 1;
        self.clock += 1;
        // A region of 9 cells has at most 20 edge neighbours.
        let mut frontier = Vec::with_capacity(4 * MAX_REGION_SIZE);
        let mut last = start;
        loop {
            for &other in grid.orthogonal.of(last) {
                if self.owner[other] == NO_REGION && self.stamp[other] != self.clock {
                    self.stamp[other] = self.clock;
                    let at = frontier.partition_point(|&cell| cell < other);
                    frontier.insert(at, other);
                }
            }
            if region.len >= size || frontier.is_empty() {
                return region;
            }
            // The cells that are about to lose every other way out go first: 9 of 10 picks in a hard fill, else 6.
            let at = if self.rng.below(10) < if self.max <= HARD_FILL_MAX { 9 } else { 6 } {
                let fewest = frontier.iter().map(|&cell| self.exits(cell)).min().unwrap_or(0);
                let count = frontier.iter().filter(|&&cell| self.exits(cell) == fewest).count();
                let pick = self.rng.below(count as u32) as usize;
                (0..frontier.len()).filter(|&k| self.exits(frontier[k]) == fewest).nth(pick).unwrap_or(0)
            } else {
                self.rng.below(frontier.len() as u32) as usize
            };
            last = frontier.remove(at);
            self.owner[last] = id;
            region.push(last);
            *self.work += 1;
        }
    }

    /// Gives the cells a permutation of the digits in `left` that fits the filled cells around them.
    fn assign(&mut self, cells: &[usize], left: u16) -> bool {
        let Some((&cell, rest)) = cells.split_first() else { return true };
        let taken = self.grid.touching.of(cell).iter().fold(0, |taken, &other| taken | self.value[other]);
        let mut options = [0; MAX_REGION_SIZE];
        let mut count = 0;
        let mut open = left & !taken;
        while open != 0 {
            options[count] = open & open.wrapping_neg();
            count += 1;
            open &= open - 1;
        }
        self.rng.shuffle(&mut options[..count]);
        for &bit in &options[..count] {
            self.value[cell] = bit;
            *self.work += 1;
            if self.assign(rest, left & !bit) {
                return true;
            }
        }
        self.value[cell] = 0;
        false
    }

    /// True when the region cuts off a free pocket of 1 to 3 cells. Those almost never get a valid fill.
    fn leaves_a_pocket(&self, region: &Region) -> bool {
        const LIMIT: usize = 4;
        let left = self.free - region.len;
        region.cells().iter().flat_map(|&cell| self.grid.orthogonal.of(cell)).any(|&start| {
            if self.owner[start] != NO_REGION {
                return false;
            }
            let mut pocket = [start; LIMIT];
            let (mut size, mut next) = (1, 0);
            while next < size && size < LIMIT {
                for &other in self.grid.orthogonal.of(pocket[next]) {
                    if size < LIMIT && self.owner[other] == NO_REGION && !pocket[..size].contains(&other) {
                        pocket[size] = other;
                        size += 1;
                    }
                }
                next += 1;
            }
            size < LIMIT && size != left
        })
    }

    /// How hard the free cells around the region are to fill: lower is better. `None` when one cannot fill.
    fn score(&mut self, region: &Region) -> Option<u32> {
        // Twice the weights of the research, so that they are integers. By the count of usable digits, then by
        // the lowest usable digit.
        const BY_COUNT: [u32; 10] = [0, 12, 4, 1, 0, 0, 0, 0, 0, 0];
        const BY_LOWEST: [u32; 9] = [0, 0, 1, 2, 4, 4, 4, 4, 4];
        let grid = self.grid;
        self.clock += 1;
        let mut score = 0;
        for &from in region.cells() {
            for &cell in grid.touching.of(from) {
                if self.owner[cell] != NO_REGION || self.stamp[cell] == self.clock {
                    continue;
                }
                self.stamp[cell] = self.clock;
                let digits = self.usable(cell);
                // A cell with no way out becomes a region of one cell, so it needs the digit 1.
                if digits == 0 || (digits & 1 == 0 && self.exits(cell) == 0) {
                    return None;
                }
                score += BY_COUNT[digits.count_ones() as usize] + BY_LOWEST[digits.trailing_zeros() as usize];
            }
        }
        (!self.leaves_a_pocket(region)).then_some(score)
    }

    /// Adds a region at `start` of at least `smallest` cells, when one of the tries fits.
    fn try_region(&mut self, start: usize, smallest: usize) -> bool {
        let id = self.regions.len();
        let wanted = if self.max <= HARD_FILL_MAX { 3 } else { 1 };
        let mut best: Option<(u32, Region, [u16; MAX_REGION_SIZE])> = None;
        let mut found = 0;
        for attempt in 0..REGION_TRIES {
            let size = if self.rng.below(10) < 4 { 2 + self.rng.below(self.max as u32 - 1) as usize } else { self.max };
            let region = self.grow(start, size.max(smallest), id);
            // A region of one cell is allowed only after half of the tries.
            if (region.len >= 2 || attempt >= REGION_TRIES / 2) && self.assign(region.cells(), (1 << region.len) - 1) {
                if let Some(score) = self.score(&region) {
                    found += 1;
                    if best.as_ref().is_none_or(|&(low, ..)| score < low) {
                        let mut bits = [0; MAX_REGION_SIZE];
                        for (bit, &cell) in bits.iter_mut().zip(region.cells()) {
                            *bit = self.value[cell];
                        }
                        best = Some((score, region, bits));
                    }
                }
            }
            for &cell in region.cells() {
                self.owner[cell] = NO_REGION;
                self.value[cell] = 0;
            }
            if found == wanted {
                break;
            }
        }
        let Some((_, region, bits)) = best else { return false };
        for (&cell, &bit) in region.cells().iter().zip(&bits) {
            self.owner[cell] = id;
            self.value[cell] = bit;
        }
        self.regions.push(Some(region));
        self.free -= region.len;
        self.refresh(&region);
        true
    }

    fn dissolve(&mut self, id: usize) {
        let Some(region) = self.regions[id].take() else { return };
        for &cell in region.cells() {
            self.owner[cell] = NO_REGION;
            self.value[cell] = 0;
        }
        self.free += region.len;
        self.refresh(&region);
    }

    /// Frees the regions that touch the cell: each one with chance 0.7, and at least one.
    fn dissolve_around(&mut self, cell: usize) {
        let mut ids: Vec<usize> =
            self.grid.touching.of(cell).iter().map(|&other| self.owner[other]).filter(|&id| id != NO_REGION).collect();
        ids.sort_unstable();
        ids.dedup();
        if ids.is_empty() {
            return;
        }
        let sure = ids[self.rng.below(ids.len() as u32) as usize];
        for id in ids {
            if id == sure || self.rng.below(10) < 7 {
                self.dissolve(id);
            }
        }
    }

    /// Frees every region in the square around the cell. It breaks a spot that fails again and again.
    fn dissolve_square(&mut self, cell: usize, reach: usize) {
        let Grid { rows, cols, .. } = *self.grid;
        let (row, col) = (cell / cols, cell % cols);
        for r in row.saturating_sub(reach)..rows.min(row + reach + 1) {
            for c in col.saturating_sub(reach)..cols.min(col + reach + 1) {
                let id = self.owner[r * cols + c];
                if id != NO_REGION {
                    self.dissolve(id);
                }
            }
        }
    }
}

/// The layout for a maximum region size of 4. With 4 digits, each 2 x 2 block holds all of them. So every second
/// row uses the same two digits, in one of two phases (or every second column). This draws such a solution first
/// and then cuts it into regions that hold 1 to their size.
fn cut_colouring(grid: &Grid, rng: &mut Rng, work: &mut u64, stop: Stop) -> Option<(Vec<usize>, Vec<u8>)> {
    const COLOURINGS: u32 = 200;
    const CUTS_PER_CELL: usize = 40;
    // Many colourings cut into plain 2 x 2 blocks only, so without redraws most seeds give that one layout.
    const BLOCK_REDRAWS: u32 = 20;
    let Grid { rows, cols, .. } = *grid;
    let total = grid.cells();
    // The cells in order along the short side, so that a dead end shows early.
    let order: Vec<usize> = (0..total).map(|k| if cols <= rows { k } else { (k % rows) * cols + k / rows }).collect();
    let (mut redraws, mut blocks) = (0, None);
    for _ in 0..COLOURINGS {
        if stop.hit(*work) {
            return None;
        }
        let by_row = rng.below(2) == 0;
        let mut digits = [1, 2, 3, 4];
        rng.shuffle(&mut digits);
        let phases: Vec<usize> = (0..rows.max(cols)).map(|_| rng.below(2) as usize).collect();
        let solution: Vec<u8> = (0..total)
            .map(|cell| {
                let (row, col) = (cell / cols, cell % cols);
                let (line, along) = if by_row { (row, col) } else { (col, row) };
                digits[line % 2 * 2 + (along + phases[line]) % 2]
            })
            .collect();
        let mut count = [0; 4];
        for &digit in &solution {
            count[usize::from(digit) - 1] += 1;
        }
        // Each region with a digit also holds all lower digits.
        if !count.is_sorted_by(|a, b| a >= b) {
            continue;
        }
        let mut cut = Cut {
            grid,
            order: &order,
            solution: &solution,
            owner: vec![NO_REGION; total],
            budget: CUTS_PER_CELL * total,
            rng,
            work,
            stop,
        };
        if cut.from(0, 0) {
            let owner = cut.owner;
            // A 2 x 2 grid has no other layout.
            if total > 4 && redraws < BLOCK_REDRAWS && is_blocks(grid, &owner) {
                redraws += 1;
                blocks = Some((owner, solution));
                continue;
            }
            return Some((owner, solution));
        }
    }
    blocks
}

/// True when each region is one 2 x 2 block.
fn is_blocks(grid: &Grid, owner: &[usize]) -> bool {
    let Grid { rows, cols, .. } = *grid;
    rows % 2 == 0
        && cols % 2 == 0
        && (0..grid.cells()).all(|cell| owner[cell] == owner[(cell / cols & !1) * cols + (cell % cols & !1)])
}

/// The search that cuts a solved grid into regions.
struct Cut<'a> {
    grid: &'a Grid,
    order: &'a [usize],
    solution: &'a [u8],
    owner: Vec<usize>,
    budget: usize,
    rng: &'a mut Rng,
    work: &'a mut u64,
    stop: Stop<'a>,
}

impl Cut<'_> {
    /// Gives a region to each free cell from `order[at]` on. `id` is the next region id.
    fn from(&mut self, mut at: usize, id: usize) -> bool {
        while at < self.order.len() && self.owner[self.order[at]] != NO_REGION {
            at += 1;
        }
        if at == self.order.len() {
            return true;
        }
        if self.budget == 0 || self.stop.hit(*self.work) {
            return false;
        }
        self.budget -= 1;
        let start = self.order[at];
        let (mut seen, mut found) = (Vec::new(), Vec::new());
        self.extend(Region::new(start), 1 << (self.solution[start] - 1), &mut seen, &mut found);
        self.rng.shuffle(&mut found);
        // Large regions first: the counts of the digits leave little room for small ones.
        found.sort_by_key(|region| std::cmp::Reverse(region.len));
        for region in found {
            for &cell in region.cells() {
                self.owner[cell] = id;
            }
            if self.from(at + 1, id + 1) {
                return true;
            }
            for &cell in region.cells() {
                self.owner[cell] = NO_REGION;
            }
            if self.budget == 0 {
                return false;
            }
        }
        false
    }

    /// Collects the free regions that hold `region` and have the digits 1 to their size. `used` has one bit
    /// for each digit of `region`. `seen` holds the sorted cells of each region that was visited.
    fn extend(&mut self, region: Region, used: u8, seen: &mut Vec<[usize; 4]>, found: &mut Vec<Region>) {
        let mut key = [NO_REGION; 4];
        key[..region.len].copy_from_slice(region.cells());
        key.sort_unstable();
        if seen.contains(&key) {
            return;
        }
        seen.push(key);
        *self.work += 1;
        if u32::from(used) == (1 << region.len) - 1 {
            found.push(region);
        }
        if region.len == 4 {
            return;
        }
        let grid = self.grid;
        for &cell in region.cells() {
            for &other in grid.orthogonal.of(cell) {
                let bit = 1 << (self.solution[other] - 1);
                if self.owner[other] == NO_REGION && used & bit == 0 {
                    let mut larger = region;
                    larger.push(other);
                    self.extend(larger, used | bit, seen, found);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{Fill, Grid, Rng, Saved};

    #[test]
    fn work_counts_the_digit_tries_and_the_rescan() {
        let grid = Grid::new(2, 2);
        let (mut rng, mut work) = (Rng::new(1), 0);
        let mut fill = Fill::new(&grid, 4, &mut rng, &mut work);
        assert!(fill.assign(&[0, 1], 0b11));
        assert_eq!(*fill.work, 2);
        let state = Saved { owner: fill.owner.clone(), value: fill.value.clone(), regions: Vec::new(), spot: 0 };
        fill.return_to(&state, 4);
        assert_eq!(*fill.work, 6);
    }
}
