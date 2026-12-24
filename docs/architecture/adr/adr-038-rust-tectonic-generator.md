---
status: DRAFT
---

# ADR-038: The Tectonic generator in Rust

| Field   | Value      |
| ------- | ---------- |
| Project | Sudoku     |
| Status  | Proposed   |
| Date    | 2026-12-24 |
| Contact | Felix      |

## Context

The TypeScript generator was too slow on the phone. A study predicted up to 9 minutes for one Hard puzzle and up to
16 minutes for one Expert puzzle on the reference phone. The study is in
[`docs/research/2026-12-23-tectonic-generator-performance/`](../../research/2026-12-23-tectonic-generator-performance/report.md).

Every setting that the player can pick must take at most 2 s: rows and columns from 2 to 25, maximum region size from
4 to 9 and four levels. The generator also ran on the JS thread, so it blocked the screen (TF-37).

## Alternatives Evaluated

| Option | For | Against |
| --- | --- | --- |
| **A Rust crate behind a local Expo module** | Native speed. It runs off the JS thread. One source for Android, iOS and the tests | A second language and toolchain. The solving rules exist twice |
| Faster TypeScript | No new toolchain | Hermes has no JIT. The generator stays on the JS thread |
| A puzzle bank in the app | No generation time on the phone | The custom settings are too many for a bank: size, region size and level |
| A pool that fills ahead of time (ADR-011) | Hides the time for a repeated setting | The first puzzle of a setting still waits |
| `uniffi-bindgen-react-native` for the bridge | It generates the bindings | One more build tool. The bridge is one function |

## Decision

1. Puzzle generation is in the crate `shared/tectonic-generator`. There is one generator. The TypeScript generator is
   removed.
2. The app calls the crate through the local Expo module `mobile/modules/tectonic-generator`, on its own queue.
3. Tests on a computer load the same crate as WebAssembly. `@sudoku/core` loads no WebAssembly and no native code
   (SUD-04).
4. The same request gives the same puzzle on Android, iOS and WebAssembly, on any number of threads. The crate uses
   no clock and no hash order.
5. A work limit counts work, not time. When it stops the search, the app gets the best puzzle with its real level.
   The limit is 1 900 000 units for all attempts, and 900 000 units for one attempt. Decision 11 gives the rules.
6. The TypeScript solver and grader stay in `@sudoku/core`. They grade scans and give hints. A test grades the Rust
   puzzles with them, so that the two rule sets do not drift apart.
7. The targets:
   - At most 2 s on the reference phone, slowest of 12 seeds.
   - A level that exists has at least 10 of 12 level hits and 8 of 12 range hits.
   - A setting that misses gets 100 seeds: 83 level hits and 67 range hits pass.
8. When a setting misses a target, take the first step that works. Each step after the first needs the developer's
   approval:
   1. Faster Rust code and more than one core.
   2. A lower range bar for that setting.
   3. A new meaning of Hard, for every setting.
   4. More than 2 s for that setting, with a loading screen.
9. The maximum region size is a ceiling. Each puzzle has at least one region of that size, or of the largest size
   that fits.
10. Across many puzzles, the average region has at least 70 % of the maximum size. This applies to a grid with at
    least 3 times as many cells as the maximum size. At maximum size 4 with an even number of rows and of columns,
    every region has 4 cells. No other layout exists.

11. The search runs attempts side by side:
    - Each attempt has its own random sequence from the seed and its index. Attempt 0 has the sequence of the seed.
    - Up to min(4, cores) threads run attempts. All threads start at once. WebAssembly runs the same search on one
      thread.
    - The result is the one of a loop over the indexes. The lowest index with the level and its range wins.
    - Else a level hit comes before a level miss. Among level hits, the hard steps nearest to the range win.
    - Else the nearest level wins, as before. At the same rank, the lowest index wins.
    - The search counts the work in index order. It stops when the work reaches the limit and it has a puzzle. So it
      can pass the limit by one attempt.
    - A level hit outside the range does not end the search.
    - At 900 000 units, one attempt stops its layout, carve, grade and adjustment. It drops a puzzle without a full
      grade. Attempt 0 always finishes its layout, first pass and first grade.
    - There are at most 100 000 attempts. This replaces the 200 attempts of
      [ADR-036](adr-036-tectonic-second-game.md).

A throwaway prototype on the reference phone showed that 4 threads make the worst time 1.2 to 1.8 times shorter.
8 threads were not better than 1 thread on many settings.

A later phone run compared two starts: attempt 0 alone first, or all threads at once. On the slow searches of large grids,
attempt 0 alone first was 3 to 25 % slower. All at once was slower on average on grids where attempt 0 often has the hit:
25 x 25, region size 5, Expert took 404 ms against 320 ms. All threads start at once, because the 2 s target is about
the worst time. The choice does not change a puzzle.

The work limit is 1 900 000 units. At 2 000 000 units, 20 x 24, region size 9, Hard, seed 0 took 1.93 to 2.25 s.
At 1 900 000 units, it took 1.90 to 1.93 s.

The range order among level hits matters most where the range is narrow. At 2 x 25, region size 5, Medium, it cuts the
mean distance of 100 seeds from 8.7 to 2.7 hard steps per 100 cells. It changes no hit count.

## Amendment 2026-12-24: grids over 25 cells a side

Custom grids go up to 50 x 50 ([ADR-036](adr-036-tectonic-second-game.md)). Decision 7 keeps its 2 s target for rows and
columns up to 25. A grid with a longer side has no time target. The work limits, the ranges and the puzzles of the
smaller grids do not change.

These times come from a PC with 12 cores, with 3 seeds and 4 threads. Nobody measured a phone.

| Size | Slowest of region size 5, 7 and 9, all levels | Slowest setting |
| --- | --- | --- |
| 30 x 30 | 3.4 s | size 5, Expert |
| 40 x 40 | 3.3 s | size 5, Expert |
| 50 x 50 | 3.7 s | size 5, Expert |

All 36 settings finished. 35 of them hit the level with all 3 seeds. 50 x 50, size 9, Hard hit it with 2 of 3. The peak
memory of 50 x 50, size 5, Expert was 86 MB. The ranges of `sweep` come from smaller grids.

## Results (2026-12-24)

These results come from before decision 11: one thread, a limit of 900 000 units and at most 200 attempts. A new run
of `sweep` must replace them.

`sweep` of the crate ran every setting. Its lines are in
[`sweep.csv`](../../research/2026-12-23-tectonic-generator-performance/sweep.csv). The
[quality record](../10-quality-requirements.md#105-measurements-on-the-device) now holds the phone times of the
final generator, not the times of this run.

- **Time:** each setting that the phone run timed takes at most 1.88 s, in serial runs on an idle phone. The run timed
  about 100 settings, not all settings. With three runs in parallel, some settings passed 2 s (worst 2.22 s). The time
  in the app is not measured.
- **Easy:** all 3 019 settings pass.
- **Medium:** 2 771 pass, 192 miss. 182 of the misses have a level hit rate of 83 % or more and miss the range bar.
- **Hard:** 1 937 pass, 707 miss.
- **Expert:** 2 591 pass, 264 miss.
- The other settings have no hit of their level.
- Medium misses only on grids of 50 cells or less, and Expert on grids of 75 cells or less. Above 75 cells, each
  Medium and Expert setting passes.
- At maximum region size 9, 459 of 516 Hard settings with a hit of the level miss.
- At maximum region size 4, no Hard setting with a hit of the level passes.

These misses need a decision of the developer (decision 8, steps 2 to 4). Possible fixes, none of them tested:

| Miss | Possible fix |
| --- | --- |
| Range only, mostly Medium on small grids | Step 2: a lower range bar, or wider ranges for small grids. One hard step on 20 cells is 5 per 100 cells |
| Hard at maximum region size 9 | A faster carver and grade, so that more patches fit in the limit. Or step 4: more than 2 s |
| Hard at maximum region size 4 | Step 3: a new meaning of Hard. Without a limit, it still misses |

## Consequences

- A new clone needs Rust with the WebAssembly target. A phone build needs the targets of its platform. CI installs
  them.
- A seed gives another puzzle than before. A saved game holds its layout and givens, so it does not change.
- A search uses up to 4 cores, so it uses more power than one thread. WebAssembly has one thread. So a search that
  reaches the work limit takes longer on a computer test than on a phone.
- A change to a solving rule needs the change in Rust and in TypeScript.
- Hard at maximum region size 4 misses the hit target.
- A preset level is switched on only when it passes the targets on the phone. Every level is on at every preset size. An
  amendment of [ADR-036](adr-036-tectonic-second-game.md) records the pairs.

## Reassessment Triggers

- The phone times miss the 2 s target. Then follow the steps of decision 8.
- A second feature needs native code from Rust. Then consider generated bindings.
- The test of decision 6 fails often. Then consider one rule set in Rust for the hints too.
