//! A plain solve with the six techniques of `techniques.ts`. It takes the steps of `solveByTechnique` in
//! `grade.ts`, so both count the same hard steps.

use crate::stop::Stop;
use crate::topology::{bits, is_open, Layout};
use crate::Level;

/// The work of one step, trial or pass of singles. It takes about as long as 10 units of the carver.
const GRADE_UNIT: u64 = 10;

/// The highest digit.
const DIGITS: usize = 9;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Grade {
    /// The hardest technique of the solve. It is `Expert` when the techniques do not finish the puzzle (ADR-036).
    pub level: Level,
    pub solved: bool,
    /// The steps that are not a naked or hidden single.
    pub hard_steps: u32,
}

/// Grades a board of one digit or 0 for each cell. Each step, trial and pass of singles adds `GRADE_UNIT` to `work`.
pub fn grade(layout: &Layout, givens: &[u8], work: &mut u64) -> Grade {
    grade_until(layout, givens, work, Stop::NEVER).expect("nothing stops it")
}

/// As `grade`. `None` when `stop` ends the solve before the board is full. A cut solve has no true level.
pub(crate) fn grade_until(layout: &Layout, givens: &[u8], work: &mut u64, stop: Stop) -> Option<Grade> {
    let mut hardest = Level::Easy;
    let mut hard_steps = 0;
    let mut solved = false;
    let mut trials = Trials::new(layout);
    if let Some(mut state) = State::new(layout, givens) {
        while state.propagate(work) {
            if !state.values.contains(&0) {
                solved = true;
                break;
            }
            if stop.hit(*work) {
                break;
            }
            let Some((level, eliminations)) = state.next_step(&mut trials, work, stop) else { break };
            if !state.eliminate(&eliminations) {
                break;
            }
            *work += GRADE_UNIT;
            hard_steps += 1;
            hardest = hardest.max(level);
        }
    }
    if !solved && stop.hit(*work) {
        return None;
    }
    Some(Grade { level: if solved { hardest } else { Level::Expert }, solved, hard_steps })
}

/// Each cell that loses digits, with the mask of those digits.
type Eliminations = Vec<(usize, u16)>;

/// The trials without a contradiction. A later solve step only rules out digits. Such a trial still has no
/// contradiction, as long as no cell changes in a region that the trial changed.
struct Trials {
    /// The candidates at the last look, and the look at which each region last changed.
    seen: Vec<u16>,
    changed_at: Vec<u32>,
    looks: u32,
    /// For each cell and digit: the look of the failed trial and the regions that it changed.
    failed: Vec<Option<(u32, Vec<usize>)>>,
}

impl Trials {
    fn new(layout: &Layout) -> Self {
        Trials {
            seen: vec![0; layout.cells()],
            changed_at: vec![0; layout.regions.len()],
            looks: 0,
            failed: vec![None; layout.cells() * DIGITS],
        }
    }

    /// Notes the regions that changed since the last look.
    fn look(&mut self, state: &State) {
        self.looks += 1;
        for (cell, (seen, &now)) in self.seen.iter_mut().zip(&state.cands).enumerate() {
            if *seen != now {
                *seen = now;
                self.changed_at[state.layout.region_of[cell]] = self.looks;
            }
        }
    }

    fn still_fails(&self, cell: usize, bit: u16) -> bool {
        let failed = &self.failed[cell * DIGITS + bit.trailing_zeros() as usize];
        failed.as_ref().is_some_and(|(look, regions)| regions.iter().all(|&region| self.changed_at[region] <= *look))
    }

    /// Records a trial from `before` that ended in `after` without a contradiction.
    fn record(&mut self, cell: usize, bit: u16, before: &State, after: &State) {
        let mut regions: Vec<usize> = (0..before.cands.len())
            .filter(|&at| before.cands[at] != after.cands[at])
            .map(|at| before.layout.region_of[at])
            .collect();
        // The assumption changes nothing in a cell with one digit, but the trial still depends on its region.
        regions.push(before.layout.region_of[cell]);
        regions.sort_unstable();
        regions.dedup();
        self.failed[cell * DIGITS + bit.trailing_zeros() as usize] = Some((self.looks, regions));
    }
}

/// The digits that can still go in each cell. A cell with a digit has a value over 0 and only that bit.
#[derive(Clone)]
struct State<'a> {
    layout: &'a Layout,
    cands: Vec<u16>,
    values: Vec<u8>,
}

impl<'a> State<'a> {
    /// `None` when the board breaks a rule or a cell has no digit left.
    fn new(layout: &'a Layout, givens: &[u8]) -> Option<Self> {
        let cands = (0..layout.cells())
            .map(|cell| {
                let taken = layout.peers[cell]
                    .iter()
                    .filter(|&&peer| givens[peer] != 0)
                    .fold(0, |mask, &peer| mask | 1 << (givens[peer] - 1));
                let own = match givens[cell] {
                    0 => layout.full[cell],
                    digit => layout.full[cell] & (1 << (digit - 1)),
                };
                own & !taken
            })
            .collect::<Vec<u16>>();
        (!cands.contains(&0)).then(|| State { layout, cands, values: givens.to_vec() })
    }

    fn open(&self, region: &[usize]) -> Vec<usize> {
        region.iter().copied().filter(|&cell| self.values[cell] == 0).collect()
    }

    /// False when the digit is not a candidate or it empties a peer.
    fn place(&mut self, cell: usize, bit: u16) -> bool {
        if self.cands[cell] & bit == 0 {
            return false;
        }
        self.values[cell] = bit.trailing_zeros() as u8 + 1;
        self.cands[cell] = bit;
        let layout = self.layout;
        for &peer in &layout.peers[cell] {
            let mask = self.cands[peer];
            if mask & bit == 0 {
                continue;
            }
            if mask == bit {
                return false;
            }
            self.cands[peer] = mask & !bit;
        }
        true
    }

    /// False when a cell has no digit left.
    fn eliminate(&mut self, eliminations: &Eliminations) -> bool {
        eliminations.iter().all(|&(cell, mask)| {
            self.cands[cell] &= !mask;
            self.cands[cell] != 0
        })
    }

    /// Naked and hidden singles until nothing changes. False on a contradiction.
    fn propagate(&mut self, work: &mut u64) -> bool {
        let layout = self.layout;
        let mut changed = true;
        while changed {
            changed = false;
            *work += GRADE_UNIT;
            for cell in 0..self.cands.len() {
                let mask = self.cands[cell];
                if self.values[cell] == 0 && mask != 0 && !is_open(mask) {
                    if !self.place(cell, mask) {
                        return false;
                    }
                    changed = true;
                }
            }
            for region in &layout.regions {
                let (mut once, mut twice, mut placed) = (0, 0, 0);
                for &cell in region {
                    if self.values[cell] != 0 {
                        placed |= 1 << (self.values[cell] - 1);
                    } else {
                        twice |= once & self.cands[cell];
                        once |= self.cands[cell];
                    }
                }
                if once | placed != (1 << region.len()) - 1 {
                    return false;
                }
                for bit in bits(once & !twice) {
                    let holder = region.iter().find(|&&cell| self.values[cell] == 0 && self.cands[cell] & bit != 0);
                    let Some(&cell) = holder else { return false };
                    if !self.place(cell, bit) {
                        return false;
                    }
                    changed = true;
                }
            }
        }
        true
    }

    /// The first step of the easiest technique that is not a single.
    fn next_step(&self, trials: &mut Trials, work: &mut u64, stop: Stop) -> Option<(Level, Eliminations)> {
        let regions = &self.layout.regions;
        if let Some(step) = regions.iter().find_map(|region| self.shared_neighbour(region)) {
            return Some((Level::Medium, step));
        }
        let subset = regions
            .iter()
            .find_map(|region| self.naked_subset(region))
            .or_else(|| regions.iter().find_map(|region| self.hidden_subset(region)));
        if let Some(step) = subset {
            return Some((Level::Hard, step));
        }
        self.trial_and_error(trials, work, stop).map(|step| (Level::Expert, step))
    }

    /// A digit that fits only in cells of one region, and all of them touch another cell. That cell loses it.
    fn shared_neighbour(&self, region: &[usize]) -> Option<Eliminations> {
        let open = self.open(region);
        let free = open.iter().fold(0, |mask, &cell| mask | self.cands[cell]);
        bits(free).find_map(|bit| {
            let holders: Vec<usize> = open.iter().copied().filter(|&cell| self.cands[cell] & bit != 0).collect();
            if holders.len() < 2 {
                return None;
            }
            let peers = &self.layout.peers;
            let hit: Eliminations = peers[holders[0]]
                .iter()
                .filter(|&&other| {
                    self.values[other] == 0
                        && self.cands[other] & bit != 0
                        && holders.iter().all(|&holder| peers[holder].contains(&other))
                })
                .map(|&other| (other, bit))
                .collect();
            (!hit.is_empty()).then_some(hit)
        })
    }

    /// Two or three cells that hold only as many digits between them. The other cells lose those digits.
    fn naked_subset(&self, region: &[usize]) -> Option<Eliminations> {
        let open = self.open(region);
        [2, 3].into_iter().filter(|&size| open.len() > size).find_map(|size| {
            find_set(&open, size, &mut Vec::new(), &mut |set| {
                let union = set.iter().fold(0, |mask, &cell| mask | self.cands[cell]);
                if union.count_ones() as usize != set.len() {
                    return None;
                }
                let hit: Eliminations = open
                    .iter()
                    .filter(|&&cell| !set.contains(&cell) && self.cands[cell] & union != 0)
                    .map(|&cell| (cell, self.cands[cell] & union))
                    .collect();
                (!hit.is_empty()).then_some(hit)
            })
        })
    }

    /// Two or three digits that fit only in as many cells. Those cells lose every other digit.
    fn hidden_subset(&self, region: &[usize]) -> Option<Eliminations> {
        let open = self.open(region);
        let free: Vec<u16> = bits(open.iter().fold(0, |mask, &cell| mask | self.cands[cell])).collect();
        [2, 3].into_iter().filter(|&size| open.len() > size).find_map(|size| {
            find_set(&free, size, &mut Vec::new(), &mut |set| {
                let mask = set.iter().fold(0, |mask, &bit| mask | bit);
                let holders: Vec<usize> = open.iter().copied().filter(|&cell| self.cands[cell] & mask != 0).collect();
                if holders.len() != set.len() {
                    return None;
                }
                let hit: Eliminations = holders
                    .iter()
                    .filter(|&&cell| self.cands[cell] & !mask != 0)
                    .map(|&cell| (cell, self.cands[cell] & !mask))
                    .collect();
                (!hit.is_empty()).then_some(hit)
            })
        })
    }

    /// A digit that leads to a contradiction after the singles. The cells with the fewest digits go first.
    fn trial_and_error(&self, trials: &mut Trials, work: &mut u64, stop: Stop) -> Option<Eliminations> {
        trials.look(self);
        let mut open: Vec<usize> = (0..self.values.len()).filter(|&cell| self.values[cell] == 0).collect();
        // A stable sort: cells with as many digits stay in grid order.
        open.sort_by_key(|&cell| self.cands[cell].count_ones());
        open.into_iter().find_map(|cell| {
            bits(self.cands[cell])
                .find(|&bit| {
                    if stop.hit(*work) || trials.still_fails(cell, bit) {
                        return false;
                    }
                    *work += GRADE_UNIT;
                    let mut trial = self.clone();
                    let holds = trial.place(cell, bit) && trial.propagate(work);
                    if holds {
                        trials.record(cell, bit, self, &trial);
                    }
                    !holds
                })
                .map(|bit| vec![(cell, bit)])
        })
    }
}

/// The first answer of `visit` for the sets of `size` items, in the order of the items.
fn find_set<T: Copy, R>(
    items: &[T],
    size: usize,
    set: &mut Vec<T>,
    visit: &mut impl FnMut(&[T]) -> Option<R>,
) -> Option<R> {
    if set.len() == size {
        return visit(set);
    }
    for (at, &item) in items.iter().enumerate() {
        set.push(item);
        let found = find_set(&items[at + 1..], size, set, visit);
        set.pop();
        if found.is_some() {
            return found;
        }
    }
    None
}
