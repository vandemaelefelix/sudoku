//! A fixed sample of 20 settings of the sweep (`src/bin/sweep.rs`), for CI. Each one passes the hit targets of
//! ADR-038. The test has no time limit.

use tectonic_generator::{generate, step_range, Level, Request};
use Level::{Easy, Expert, Hard, Medium};

/// Rows, columns, maximum region size and level.
const SAMPLE: [(u32, u32, u32, Level); 20] = [
    (5, 4, 5, Easy),
    (5, 4, 5, Medium),
    (8, 7, 5, Easy),
    (8, 7, 5, Medium),
    (8, 7, 5, Hard),
    (8, 7, 5, Expert),
    (11, 9, 5, Medium),
    (11, 9, 5, Hard),
    (11, 9, 5, Expert),
    (8, 8, 4, Medium),
    (8, 8, 4, Expert),
    (12, 12, 6, Hard),
    (12, 12, 7, Expert),
    (16, 16, 5, Hard),
    (16, 16, 9, Expert),
    (21, 22, 5, Expert),
    (25, 12, 5, Expert),
    (25, 25, 6, Medium),
    (25, 25, 6, Hard),
    (25, 25, 9, Expert),
];

#[test]
fn each_setting_of_the_sample_keeps_its_hit_targets() {
    let missed: Vec<String> = SAMPLE
        .iter()
        .filter_map(|&(rows, cols, max_region_size, level)| {
            let (mut levels, mut ranges) = (0, 0);
            for seed in 0..12 {
                let puzzle = generate(Request { seed, rows, cols, level, max_region_size }).expect("a puzzle");
                if puzzle.level != level {
                    continue;
                }
                levels += 1;
                let cells = u64::from(rows * cols);
                let steps = u64::from(puzzle.hard_steps) * 10_000;
                ranges += u32::from(
                    step_range(level, max_region_size)
                        .is_none_or(|(low, high)| (u64::from(low) * cells..=u64::from(high) * cells).contains(&steps)),
                );
            }
            (levels < 10 || ranges < 8).then(|| format!("{rows}x{cols}/{max_region_size} {level:?} {levels} {ranges}"))
        })
        .collect();
    assert!(missed.is_empty(), "{missed:?}");
}
