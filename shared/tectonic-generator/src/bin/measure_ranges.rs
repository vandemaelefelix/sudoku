//! Prints the 25th and 75th percentile of the hard steps per 100 cells, for `src/ranges.rs`. It measures without the
//! adjustment, because the adjustment aims at the ranges. Run with `cargo run --release --bin measure_ranges`.

use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;

use tectonic_generator::{generate_unadjusted, Level, Request};

/// The puzzles for each level, maximum region size and grid.
const SEEDS: u32 = 200;

/// The hard steps per 100 cells, in hundredths, of the puzzles that hit the level.
fn measure(level: Level, max_region_size: u32, rows: u32, cols: u32) -> Vec<u64> {
    let next = AtomicU32::new(0);
    let steps = Mutex::new(Vec::new());
    std::thread::scope(|scope| {
        for _ in 0..std::thread::available_parallelism().map_or(1, |n| n.get()) {
            scope.spawn(|| loop {
                let seed = next.fetch_add(1, Ordering::Relaxed);
                if seed >= SEEDS {
                    break;
                }
                let request = Request { seed, rows, cols, level, max_region_size };
                let puzzle = generate_unadjusted(request).expect("a puzzle");
                if puzzle.level == level {
                    let per_100 = u64::from(puzzle.hard_steps) * 10_000 / u64::from(rows * cols);
                    steps.lock().expect("no panic").push(per_100);
                }
            });
        }
    });
    steps.into_inner().expect("no panic")
}

fn main() {
    for level in [Level::Medium, Level::Hard, Level::Expert] {
        for max in 4..=9 {
            // Region size 4 ends at 64 cells.
            let grids = if max == 4 { [(8, 7), (8, 8)] } else { [(11, 9), (16, 16)] };
            let mut steps: Vec<u64> = grids.iter().flat_map(|&(rows, cols)| measure(level, max, rows, cols)).collect();
            steps.sort_unstable();
            let at = |percent: usize| steps.get(steps.len().saturating_sub(1) * percent / 100).copied();
            println!("{level:?} {max}: {} hits, p25 {:?}, p75 {:?}", steps.len(), at(25), at(75));
        }
    }
}
