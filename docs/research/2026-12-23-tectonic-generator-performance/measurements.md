# Carver in Rust and in TypeScript on the reference phone

Agent-written, 2026-12-23. OnePlus 6T. The TypeScript ran in the Release app on Hermes. The Rust ran as a program from
`adb shell`. Both gave the same givens on 45 of 45 grids. `port/carver.rs.txt` is the Rust that was timed.

Rust was 11 to 47 times faster (median 28). Part of the gain comes from flat arrays instead of `Set` and `Map`.
Only the removal of givens was timed: no region layout and no grading.

| Size (maximum region size) | Level | TypeScript | Rust |
| --- | --- | --- | --- |
| 11 x 9 (5) | Expert | 91 ms | 2.6 ms |
| 16 x 16 (6) | Expert | 3113 ms | 73 ms |
| 25 x 25 (6) | Hard | 580 ms | 28 ms |
| 25 x 25 (6) | Expert | 3979 ms | 101 ms |
| 25 x 25 (9) | Expert | 718 ms | 23 ms |

`report.md` is the earlier research on the TypeScript generator. Its times are predictions.

## Sweep of the Rust generator (2026-12-24)

`sweep.csv` has one line for each of the 12 076 settings, with a work limit of 900 000 units. Columns: `level` is 0
to 3, `seeds` is the number of puzzles, `kiloWork` is the largest work in thousands.

It came from two runs of `shared/tectonic-generator/src/bin/sweep.rs`:

1. `sweep all`: 12 seeds for each setting.
2. `sweep misses`: more seeds, up to 100, for the settings that missed with at least 8 level hits and 6 range hits.
   It also took the settings without a level hit.

A setting with fewer level or range hits kept its 12 seeds. It has a small chance to pass with 100 seeds, so its
`miss` rests on 12 seeds. A setting that cannot pass any more stops at 30 seeds or later. `none` means: no hit with
the limit, and no hit in 100 single attempts without a limit. It does not prove that the level does not exist.

At maximum region size 4, a patch of 5 x 5 cells hit Hard more often than 7 x 7 at 6 x 6: 26 and 14 of 192. At
8 x 8 and 6 x 8, the two sizes tie. Neither size comes near 83 of 100. The patch stays 7 x 7.
