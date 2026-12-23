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
