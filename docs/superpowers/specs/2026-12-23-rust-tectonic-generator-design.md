# Rust Tectonic generator: design

Draft. Agent-written from a design interview. The glossary defines level hit, range hit, level that exists and work limit.

## Decisions

1. Only puzzle generation moves to Rust. There is one generator. The TypeScript generator and the carver go.
2. The app reaches Rust through a local Expo module. Tests on a PC use a WebAssembly build of the same Rust.
3. PR #475 stays a draft. A new pull request replaces it.
4. Target: every setting that the player can pick takes at most 2 s on the reference phone (slowest of 12 seeds).
5. When the work limit stops the search, the app gives the best puzzle and shows its real level.
6. A setting with a level that exists has at least 10 of 12 level hits and at least 8 of 12 range hits. A setting that misses gets 100 seeds: at least 83 level hits and 67 range hits pass.
7. The generator is written fresh. It is not an exact copy of the TypeScript generator.
8. The maximum region size is a ceiling. Each puzzle has at least one region of that size, or of the largest size that fits.
9. Across many puzzles, the average region has at least 70 % of the maximum region size. This applies to grids with at least 3 times that many cells.
   Exception: at maximum size 4 with an even number of rows and of columns, every region has 4 cells. No other layout exists.
10. A preset level is switched on when it passes the targets on the phone. This includes Hard, and Expert at 5 x 4.
11. After the build and before the merge, one full run on a PC checks every setting. A fixed list of about 30 settings is timed on the phone. CI runs a small sample.
12. iOS is required. CI builds it. The developer tests it on a Mac when the work is done. The time target applies to the reference phone only.

## More than one core

Added after the first sweep, as step 1 below. ADR-038 decision 11 holds the rules: up to 4 threads, one random sequence
for each attempt, and a work limit of 2 000 000 units. The number of threads does not change a puzzle.

## When a target cannot be met

Take the first step that works. Each step after the first needs the developer's approval, with numbers from the phone.

1. Faster Rust code and more than one core. The same seed still gives the same puzzle.
2. A lower range bar for that setting.
3. A new meaning of Hard, for every setting.
4. More than 2 s for that setting, with a loading screen.
