//! The hard steps that a level aims at. `src/bin/measure_ranges.rs` measures them.

use crate::Level;

/// Hard steps per 100 cells, in hundredths. One row for each maximum region size, from 4 to 9.
type Ranges = [(u32, u32); 6];

const MEDIUM: Ranges = [(781, 2031), (1818, 3007), (898, 1616), (390, 808), (156, 404), (101, 303)];
/// A Hard puzzle at region size 4 is rare, so that row rests on fewer puzzles than the others.
const HARD: Ranges = [(2656, 3750), (2617, 3515), (1367, 2109), (707, 1210), (404, 781), (303, 606)];
const EXPERT: Ranges = [(2031, 3214), (2929, 4375), (1515, 2323), (703, 1212), (351, 742), (234, 585)];

/// The lowest and highest hard steps per 100 cells, in hundredths. `None` for Easy and for a maximum region size
/// outside 4 to 9.
pub fn step_range(level: Level, max_region_size: u32) -> Option<(u32, u32)> {
    let ranges = match level {
        Level::Easy => return None,
        Level::Medium => &MEDIUM,
        Level::Hard => &HARD,
        Level::Expert => &EXPERT,
    };
    ranges.get(max_region_size.checked_sub(4)? as usize).copied()
}
