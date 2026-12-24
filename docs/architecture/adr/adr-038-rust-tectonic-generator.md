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
4. The same request gives the same puzzle on Android, iOS and WebAssembly. The crate uses no clock and no hash order.
5. A work limit counts work, not time. When it stops the search, the app gets the best puzzle with its real level.
   Its value comes from times on the phone. Until then no limit applies.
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

## Consequences

- A new clone needs Rust with the WebAssembly target. A phone build needs the targets of its platform. CI installs
  them.
- A seed gives another puzzle than before. A saved game holds its layout and givens, so it does not change.
- A change to a solving rule needs the change in Rust and in TypeScript.
- On a computer, Hard at maximum region size 4 misses the hit target. The phone run decides the next step.
- A preset level is switched on only when it passes the targets on the phone. This ADR does not change the offered
  pairs of [ADR-036](adr-036-tectonic-second-game.md).

## Reassessment Triggers

- The phone times miss the 2 s target. Then follow the steps of decision 8.
- A second feature needs native code from Rust. Then consider generated bindings.
- The test of decision 6 fails often. Then consider one rule set in Rust for the hints too.
