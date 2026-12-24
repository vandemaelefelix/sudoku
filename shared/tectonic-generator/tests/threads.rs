//! The thread count never changes a puzzle (ADR-038).

use tectonic_generator::{generate_on_threads, to_json, Level, Request, MAX_ATTEMPTS, WORK_LIMIT};
use Level::{Easy, Expert, Hard, Medium};

/// Rows, columns, maximum region size, level, work limit and seeds.
const SETTINGS: [(u32, u32, u32, Level, u64, u32); 14] = [
    (5, 4, 5, Easy, WORK_LIMIT, 24),
    (8, 7, 5, Medium, WORK_LIMIT, 24),
    (8, 7, 9, Hard, WORK_LIMIT, 8),
    (11, 9, 9, Hard, WORK_LIMIT, 4),
    (16, 16, 5, Expert, WORK_LIMIT, 4),
    (25, 25, 5, Expert, WORK_LIMIT, 2),
    // These end at the work limit.
    (2, 2, 4, Expert, 20_000, 24),
    (5, 4, 4, Hard, 20_000, 24),
    (8, 8, 4, Hard, WORK_LIMIT, 4),
    (8, 8, 4, Hard, 100_000, 12),
    (11, 9, 9, Hard, 100_000, 12),
    (16, 16, 9, Hard, 30_000, 4),
    (2, 25, 5, Medium, 100_000, 8),
    (25, 25, 9, Expert, 1, 2),
];

#[test]
fn every_thread_count_gives_the_same_puzzle() {
    for (rows, cols, max_region_size, level, limit, seeds) in SETTINGS {
        for seed in 0..seeds {
            let request = Request { seed, rows, cols, level, max_region_size };
            let on = |threads| {
                let puzzle = generate_on_threads(request, limit, MAX_ATTEMPTS, threads).expect("a puzzle");
                (to_json(&puzzle), puzzle.work)
            };
            let one = on(1);
            for threads in [2, 4, 8] {
                assert_eq!(on(threads), one, "{request:?}, limit {limit}, {threads} threads");
            }
        }
    }
}
