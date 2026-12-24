# Tectonic generation: how to measure it and how to make it faster

Agent-written, 2026-12-23. Prototypes only. No repository file changed. **No new code ran on the phone.**
"Phone s" below is a prediction from the counters. All sizes to 25 x 25 and region sizes 4 to 9 stay.

## Recommendation

1. Add the work counter as a check (part A).
2. Ship the faster engine first (step 1). The player sees the same difficulty and almost always the same puzzle.
3. Ship the new layout builder for region sizes 4 and 5 (step 2). It fixes the worst cases.
4. Tune one puzzle instead of comparing several (step 3), with a cap on trials (step 5) and a work limit (step 6).
5. **The user must decide on Hard (step 4).** With today's rule Hard cannot reach 2 s. With the new rule it can.
6. Time the result on the phone before the merge.

Result of all steps, main test set (8 to 11 combinations of size and region size, 127 to 139 puzzles for each level):

| Level | Today: median / p90 / max phone s | All steps | Right level and in range, today | All steps |
| --- | --- | --- | --- | --- |
| Medium | 0.29 / 3.1 / 371 | 0.11 / 0.38 / 1.8 | 93 % | 99 % |
| Hard | 5.7 / 39 / 524 | 0.25 / 1.0 / 1.8 | 83 % (today's rule and range) | 91 % (new rule and range) |
| Expert | 2.0 / 22 / 940 | 0.32 / 0.81 / 1.3 | 92 % | 91 % |

The "today" set also holds 16 x 16 with region size 7 (12 puzzles for each level). The other set does not.
The predictions for the new code are probably 10 to 20 % too low (part A), so read 1.8 s as "about 2 s".

## A. A measure that does not depend on the load

**Counter.** A build step (`build.mjs`, a TypeScript transform) makes a copy of the generator with counters. It counts
executed syntax nodes for each block, allocations, and copied elements. The production source has no counter code, so
nothing in the app gets slower. One number: `units = nodes + 105 x allocations + 36 x copied elements`.
The weights come from a fit on the phone timings. 278 million units are about 1 phone second.

| Check | Result |
| --- | --- |
| Two runs, 72 puzzles | identical |
| Again with 7 busy processes | identical. Wall time at the same moment was 1.8x (median) to 3.9x slower |
| Against the phone log of 2026-12-23 (23 medians and maxima) | r2 0.998 (log). Leave one out: typical error 9 %, worst 33 % |
| Against desktop Node with JIT (59 puzzles) | r2 0.984. Typical error 24 %. The JIT makes this worse, so do not tune on desktop time |
| Against the real Hermes VM (npm `hermes-engine-cli` 0.12, desktop, 29 puzzles) | r2 0.994. Typical error 14 % |
| Fit on the old code, used on the new code, in Hermes | step 1: real is 0.98x the prediction. All steps: 1.10x (p90 1.34x) |

What did not work: the block counts of V8 coverage. The first puzzle in a process repeats exactly, later ones do not,
because optimised code loses counts.

**Limits.** Work inside built-in functions counts only through the weights (for example `Set`, `Map`, `includes`).
A large change of code style can move the conversion. Then time the phone again and fit again.

**As a check in the repo.** `check.mjs` is a working prototype.

- It runs 24 cases with 3 seeds and compares them with `budget.json`. It needs about 50 s for a loaded laptop.
- It fails on a change of more than 5 %, up or down. An intended change updates the file, so the diff shows the cost.
- I tested it: the same code passes, and an older engine fails 23 of 24 cases.
- In the repo, use the transform as a Vite plugin with its own config, like `vitest.coverage.config.ts`. Run it in CI.
- Rust and rustls do the same with instruction counts for noisy CI, and keep some wall-time runs beside it
  ([iai-callgrind](https://lib.rs/crates/iai-callgrind), [rustls ci-bench](https://github.com/rustls/rustls/blob/main/ci-bench),
  [rustc perf](https://internals.rust-lang.org/t/what-is-perf-rust-lang-org-measuring-and-why-is-instructions-u-the-default/9815)).

## B. Where the work goes today

Median and maximum in predicted phone seconds. Shares are of the total units. 4 seeds at 25 x 25 / 5, 3 at 8 x 8 / 4,
12 to 24 elsewhere. "Trials" is part of the carve or the patches. "Extra" is candidates at the right level that were
dropped. "Miss" is attempts at the wrong level.

| Size / region, level | Median | Max | Attempts | Layout | First carve | Patches | Grading | Trials | Extra | Miss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5 x 4 / 5 Hard | 5.5 | 5.9 | 24.8 | 2 % | 1 % | 95 % | 0 % | 0 % | 2 % | 94 % |
| 8 x 7 / 5 Expert | 0.85 | 3.4 | 2.6 | 11 % | 22 % | 62 % | 4 % | 65 % | 57 % | 0 % |
| 11 x 9 / 5 Hard | 2.5 | 13.7 | 4.8 | 6 % | 4 % | 87 % | 2 % | 0 % | 18 % | 71 % |
| 11 x 9 / 5 Expert | 1.1 | 6.1 | 2.0 | 4 % | 55 % | 19 % | 22 % | 65 % | 59 % | 0 % |
| 25 x 25 / 5 Medium | 104 | 371 | 2.3 | 98 % | 1 % | 0 % | 1 % | 0 % | 65 % | 0 % |
| 25 x 25 / 6 Medium | 2.5 | 3.0 | 2.4 | 10 % | 58 % | 0 % | 31 % | 0 % | 58 % | 0 % |
| 25 x 25 / 6 Hard | 1.2 | 13.5 | 1.3 | 3 % | 26 % | 57 % | 13 % | 0 % | 0 % | 37 % |
| 25 x 25 / 6 Expert | 13.9 | 76 | 2.1 | 1 % | 75 % | 0 % | 25 % | 68 % | 55 % | 0 % |
| 25 x 25 / 9 Hard | 39 | 53 | 21.1 | 4 % | 16 % | 78 % | 1 % | 0 % | 1 % | 95 % |
| 8 x 8 / 4 Hard | 247 | 266 | 23.3 | 95 % | 0 % | 5 % | 0 % | 0 % | 0 % | 96 % |

- **Layout** is the whole problem at region sizes 4 and 5 on larger grids. The repair walks around and often fails.
- **Hard** loses 71 to 96 % in most cases on attempts without a subset step.
- **Expert** spends about two thirds on trials, then drops half of the finished puzzles.
- Each puzzle is graded twice, by the slow solver.

**What Hard means today.** A Hard puzzle has 1.0 to 1.6 subset steps, at every size. At 25 x 25 / 6 that is 1.6 subset steps
among 111 shared-neighbour steps. A Medium puzzle there has 100. So the label Hard costs the most and changes the least.

## Options, each measured

Predicted phone seconds: median / max. Same seeds in steps 0 to 3. Step 4 onwards uses more seeds (20 to 60).

| Step (each adds to the one above) | 11x9/5 Hard | 11x9/5 Expert | 25x25/5 Medium | 25x25/6 Hard | 25x25/6 Expert | 25x25/9 Hard | 25x25/9 Expert |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 Today | 2.5 / 13.7 | 1.1 / 6.1 | 104 / 371 | 1.2 / 13.5 | 13.9 / 76 | 39 / 53 | 2.0 / 22 |
| 1 Faster engine | 1.3 / 7.6 | 0.20 / 1.0 | 26 / 95 | 0.40 / 6.5 | 2.1 / 9.0 | 18 / 25 | 0.52 / 4.9 |
| 2 New layout builder | 2.0 / 10.1 | 0.26 / 1.1 | 0.70 / 1.1 | same | same | same | same |
| 3 Tune in place | 1.4 / 8.9 | 0.19 / 1.0 | 0.63 / 0.70 | 0.40 / 6.6 | 1.3 / 3.2 | 14 / 25 | 0.52 / 3.5 |
| 4 New Hard rule | 0.17 / 1.0 | - | - | 0.35 / 1.7 | - | 0.58 / 1.6 | - |
| 5 Cap of 80 trials | - | 0.15 / 0.83 | - | - | 0.51 / 1.3 | - | 0.67 / 3.5 |
| 6 Work limit | same | same | - | 0.35 / 1.5 | 0.51 / 1.2 | same | 0.67 / 1.5 |

| Step | What it does | Changes the puzzles? | Changes the difficulty? |
| --- | --- | --- | --- |
| 1 | Masks and flat arrays, no trial of the right digit, a grader that looks only at changed regions (7x less work) and runs once | Almost never: 1 of 1388 | No |
| 2 | Size 5: take the best of 3 regions, and go back to the best state after 30 steps without progress. Size 4: draw the digits first, then cut the regions | Yes, region sizes 4 and 5, also the presets and Easy | No |
| 3 | Too many hard steps: give givens back. Too few: carve patches again. Aims at the range | Yes, all but Easy | Same ranges, better kept |
| 4 | Hard = no trial and error, and more hard steps than Medium allows. A subset step is no longer required | Yes, Hard | **Yes, the meaning of Hard** |
| 5 | A removal that needs over 80 trials is refused | Yes, Expert | A little: 25 x 25 / 5 goes from 22 to 16 trial steps |
| 6 | Stop the search after a fixed amount of counted work. It is the same on every device | Only the slow ones | No, but more misses |

- Step 1: 0 of 556 puzzles differ in the main set and 1 of 832 in the small set. In 1.77 million removals the answer was
  always the same as today. The one difference comes from `needed`, which depends on the order of the rules.
- Step 2: 25 x 25 / 5 layout alone: about 0.14 s median, 0.7 s slowest of 40, no failures. Before, 2 of 10 tries worked.
  The share of regions with 5 cells stays near 78 %.
- All 1854 puzzles of the final variant solve with the techniques, so each has one solution. The present grader checked this.

**Consistency.** Hard steps per 100 cells, p10 - median - p90, puzzles at the right level:

| Case | Today | All steps |
| --- | --- | --- |
| 25x25/6 Medium | 14.7 - 15.8 - 17.4 (6 of 12 in range) | 13.9 - 15.0 - 15.8 (24 of 24) |
| 25x25/6 Hard | 15.5 - 18.2 - 19.5 | 16.2 - 18.1 - 19.8 |
| 25x25/6 Expert | 19.8 - 21.4 - 24.6 (8 of 12) | 18.1 - 21.1 - 22.7 (23 of 24) |
| 25x25/5 Expert | 47 - 49 - 77 (2 of 4) | 36 - 42 - 47 (23 of 24) |
| 11x9/5 Medium | 19.2 - 25.3 - 29.3 | 18.2 - 23.2 - 29.3 |
| 11x9/5 Hard | 29.3 - 31.3 - 36.4 | 32.3 - 33.3 - 35.4 |

### The choice for Hard

Subset steps are rare. On an 11 x 9 / 5 layout, no search variant (6 kinds of patch, or new layouts) found one for less
than 0.6 phone s on average. At region size 9 the average is about 1.9 s or more, without the layout. That is an average, so many puzzles take far longer.

| | Keep the rule | New rule |
| --- | --- | --- |
| Hard means | At least one subset step | More steps than any Medium puzzle |
| Over 2 s, main set | 50 % of puzzles after steps 1 to 3 | 0 % |
| Cost | Too slow, and close to Medium in effort | Most Hard puzzles have no subset step. The grade of a scan needs the same rule |

Medium and Hard ranges touch. For a clearer gap, lower the Medium range. I did not test that.

## What cannot reach 2 s, or only by a miss

- **Hard with today's rule**, at most sizes.
- **With the work limit**, all 1854 tested puzzles are predicted at 1.84 s or less. With the correction of 10 to 20 %, the
  slowest (8 x 8 / 4, 25 x 25 / 9 Hard) can pass 2 s. The price is a lower hit rate for these cases:

| Case | Right level | Without the limit |
| --- | --- | --- |
| 25 x 25 / 5 Hard | 18 of 24 | 24 of 24, max 3.9 s |
| 25 x 25 / 9 Expert | 18 of 24 | 24 of 24, max 3.5 s |
| 16 x 16 / 9 Expert | 23 of 30 | 30 of 30, max 3.8 s |
| 8 x 8 / 4 Expert | 16 of 20 | 20 of 20, max 4.1 s |

- **Levels that hardly exist at a size:** 2 x 2, 3 x 3, 2 x 25 and 7 x 9 / 4 Expert miss with any option. 5 x 4 Hard hits
  30 of 60. The limit stops these early. Hide those levels, or show the real level as today.

## 50 x 50 (steps 1 to 5, no work limit, 8 seeds)

| Region size | Easy | Medium | Hard | Expert |
| --- | --- | --- | --- | --- |
| 5 | 2.2 / 3.9 | 3.7 / 5.3 | 3.7 / 5.5 | 4.2 / 5.9 |
| 6 | 1.1 / 1.5 | 2.2 / 2.7 | 2.2 / 2.6 | 3.0 / 4.2 |
| 7 | 0.7 / 0.8 | 1.2 / 1.4 | 1.1 / 1.3 | 1.6 / 1.9 |
| 9 | 0.5 / 0.6 | 0.6 / 0.7 | 2.4 / 2.4, **0 of 8 hit** | 1.7 / 3.0 |

Work grows about 4 to 7 times for 4 times the cells. So 50 x 50 is possible in 1 to 6 s, not in 2 s for each setting.
Hard at region size 9 needs a larger tuning limit on large grids. Region size 8 was not run.

## Not measured

- The phone, for any new code. The play feel of the new Hard and of the size 4 layouts.
- Generation ahead of time (the pool of ADR-011) or off the main thread. Both hide the wait and combine with all steps.
- I found no published method for Suguru generation that beats this. The sources describe the same "fill, then remove" way.

## Files

`build.mjs`, `counters.mjs` (the measure), `check.mjs` (the check), `counted.mjs`, `sum2.mjs` (tables), `hbundle.mjs`, `hval.mjs`
(Hermes), `cmpcarve.mjs` (engine against today). Engines: `base/` today, `fast2/` step 1, `fill/` step 2, `tune/` steps 3 to 5,
`cap/` step 6. They are prototypes, not code to merge.
