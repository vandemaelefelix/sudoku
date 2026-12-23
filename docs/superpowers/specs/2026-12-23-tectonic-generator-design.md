# Tectonic generator: faster carving and even difficulty

Date: 2026-12-23. Status: design approved, spec in review. Agent-written.

Issue: [#463](https://github.com/vandemaelefelix/sudoku/issues/463). This spec replaces its first approach, the carve
window of pull request #464.

## Problem

- Carving solves the whole board again after each removed given. A large Hard puzzle takes seconds.
- The level names only the hardest technique. Two puzzles of one level can need very different amounts of work.

## Goals

1. Every size that a player can pick (2 x 2 to 25 x 25) is playable within 2 s on the reference device (QR-12).
2. The number of hard steps falls in a set range for each level.
3. A 50 x 50 grid generates in a development build, with no time target.

A **hard step** is a solving step that is not a naked single or a hidden single.

## Not included

- A board that draws, saves or syncs a 50 x 50 grid.
- Hard for the preset sizes.
- Any change to Sudoku.

## Design

### 1. Incremental solver

- A new module in `shared/core/src/tectonic/` records why each digit was ruled out.
- When carving removes a given, it retracts only the conclusions that depend on it. Then it solves that part again.
- It stops when it finds the removed digit again.
- When the removal fails, it restores the earlier state.
- It uses the rules of the six techniques. The present solver stays for grades and hints.

The result of each removal must equal the result of the present solver.

### 2. Reach the level

When a Hard or Expert puzzle has no step of its level:

1. Pick a random 5 x 5 patch.
2. Put back its givens.
3. Remove them again in a new order.

Repeat until the level appears or the limit ends. Carving keeps all steps of the level. It does not stop at the first
one, because that removes most of them.

### 3. Range of hard steps

- A table gives a range of hard steps per 100 cells, for each level and maximum region size.
- Easy has no hard steps. It keeps the present rule.
- The first ranges are the 25th to 75th percentile of many generated puzzles. The developer changes them after play.

### 4. When the generator misses

| Case | Result |
| --- | --- |
| Right level, count outside the range | The candidate with the closest count |
| Wrong level | The present miss rule of ADR-036: the nearest level, shown as it is |

The generator has a fixed number of candidates, so it always ends. The same input gives the same puzzle on every device.

## Changes to decisions and records

- ADR-036 gets an amendment. A seed gives another puzzle than before, also for the preset sizes.
- Saved games keep their givens, so they do not change.
- The assist preview generates from a fixed seed, so its puzzle can change.
- Close #464. Start one new pull request from `develop`. Change the criteria of #463.

## Tests

1. The present solver and the incremental solver run the same removals. Their results are identical, for many seeds,
   sizes, levels and region sizes.
2. The fallback that reveals givens is part of test 1.
3. Each generated puzzle has one solution, and its grade equals its reported level.
4. The bench reports time, level hit rate and range hit rate for preset and Custom sizes.
5. The developer times generation on the reference device before the merge.

## Risks

- An error in the recorded reasons can give a wrong puzzle. Test 1 is the guard.
- A prototype took 3.9 s in the slowest case (25 x 25 Expert with a range) on a desktop. That is above the 2 s target,
  and a phone is slower. Wider ranges or fewer candidates can be necessary.
- On small grids, one step changes the count per 100 cells a lot. A range can then be too narrow to use.

## Prototype numbers

Desktop with Node. A prototype, not reviewed, and no phone.

| Case | Present | Prototype |
| --- | --- | --- |
| 25 x 25 Hard, mean | 6.1 s | 0.30 s |
| 50 x 50 Medium, one carve | 26 s | 0.21 s |

The prototype gave identical carves in 377 comparisons.
