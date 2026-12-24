---
status: DRAFT
---

# 10. Quality Requirements

## 10.1 Quality Tree

```mermaid
mindmap
  root((Sudoku<br>Quality))
    Recognition correctness
      Whole grid right, not average cell
      Rule check flags conflicts
      Low confidence marked for review
      Promote gate on fixtures
    Smooth scanning
      30 fps live outline
      Steady, not jittery
      Fast capture to grid
    Offline and private
      No network needed
      Nothing leaves without a user action
      No ads, no tracking
    Understandable architecture
      Enforced package boundaries
      One scanner entry point
      Model contract
      ADR per decision
    Everyday game
      Instant start
      Never loses progress
      Hints when stuck
```

## 10.2 How correctness targets relate

One wrong digit breaks a puzzle, so the targets are set on **whole grids** and the per-cell
targets are derived from them: a per-cell accuracy `p` gives about `p⁸¹` fully-correct grids.

| Per-cell accuracy | Grids fully right |
| --- | --- |
| 99 % | 44 % |
| 99.9 % | 92 % |
| 99.94 % | 95 % |

The **digit** is what makes a puzzle right or wrong, so the grid targets count digits only.
A **kind** mistake only changes whether a cell is editable, and the player toggles it in one tap
([ADR-006](adr/adr-006-two-head-cell-classifier.md)). Kind is measured per cell and reported, but
it does not have a whole-grid target.

Targets apply only once the fixture set is big enough for a percentage to mean something:
**at least 40 newspaper scans and 20 book-page scans** in the dev split. Below that, the numbers
are reported but do not gate.

## 10.3 Quality Scenarios

The reference device for iOS is the developer's iPhone. The walking skeleton records its model in ADR-002. The reference device for Android is the OnePlus 6T ([ADR-010](adr/adr-010-testing-and-ci.md), amendment 2026-12-15). The [measurement guide](../operations/measure-quality.md) says how QR-05 to QR-08 and QR-10 to QR-12 run on it.

| ID | Quality | Scenario | Target |
| --- | --- | --- | --- |
| QR-01 | Correctness | Newspaper fixture scans are recognised | ≥ 95 % have all 81 **digits** right |
| QR-02 | Correctness | Curved book-page fixture scans are recognised | ≥ 85 % have all 81 digits right. Below that, F-12 starts (ADR-004) |
| QR-03 | Correctness | Any single cell on the fixture set | Digit ≥ 99.94 % (follows from QR-01). Kind ≥ 99 % |
| QR-04 | Correctness | A misread digit makes the givens invalid | The correction screen flags the conflict before loading, every time |
| QR-05 | Smoothness | The camera points at a sudoku | Outline appears within 300 ms, live detection sustains ≥ 30 fps |
| QR-06 | Smoothness | The phone is held still over a page | Each drawn outline corner moves less than 2 screen points between frames, measured by logging the smoothed corners for 5 s |
| QR-07 | Smoothness | Lock-on to a filled correction screen | ≤ 1.5 s including the animation. Recognition itself ≤ 100 ms |
| QR-08 | Smoothness | Scanning for 5 minutes | No memory growth, no thermal throttling warning |
| QR-09 | Offline | Airplane mode, every feature | All of F-01 to F-11 and F-17 to F-19 work |
| QR-10 | Privacy | Network inspection during a scan | No requests at all |
| QR-11 | Everyday game | App killed mid-puzzle | Puzzle resumes at the last move, timer included |
| QR-12 | Everyday game | Cold start to a playable board, any difficulty | ≤ 2 s, served from the puzzle pool ([ADR-011](adr/adr-011-puzzle-generation-and-hints.md)) |
| QR-13 | Size | Bundled models | ≤ 1 MB in v1 |
| QR-14 | Correctness | Tectonic fixture scans, after the confidence gate and the correction step (TF-46) | ≤ 2 corrections per scan on average. ≥ 80 % of scans playable after correction. The share with all digits right is only reported |
| QR-15 | Everyday game | Tectonic generation of a Hard puzzle, at each size that offers Hard (TF-38, [ADR-036](adr/adr-036-tectonic-second-game.md)) | ≥ 10 of 12 generated puzzles are Hard, inside QR-12 |

## 10.4 First measurement

Research before M0 trained the planned network on the real cells (digit only, see the
[research record](../research/2026-10-09-cell-classifier-research.md)):

| Measure | Value |
| --- | --- |
| Per-cell digit accuracy | 98.7 % |
| Accuracy when the 1 %, 2 % or 5 % least certain cells go to review | 99.1 %, 99.3 %, 99.7 % |
| Wrong labels in the data | about 0.6 %. Every accuracy above counts them as model errors |

These numbers are optimistic: 13 % of the validation cells had a near-identical cell in training.
QR-03 (99.94 %) needs clean labels, handwriting data and the review step together. The review
step is part of the design: the correction screen marks the least certain cells.

The trained two-head model (ADR-006) gives these numbers on 1,550 real test cells. They are from
before the label check. The labels are not reviewed yet.

| Measure | Value |
| --- | --- |
| Per-cell digit accuracy | 98.71 %. 1,550 test cells, one seed, 95 % confidence interval about ±0.56 percentage points |
| Accuracy when the 1 %, 2 % or 5 % least certain cells go to review | 99.02 %, 99.14 %, 99.46 % |
| Expected calibration error (ECE) | 0.63 % |
| Wrong labels in the data | `just suspects` ranks 150 cells. 89 get under 5 % probability for their label |

The split is by group: 16,206 labelled cells in 14,899 near-duplicate groups, 80/10/10. These numbers come from the split
before [ADR-035](adr/adr-035-split-by-page.md). That split let the cells of one photo leak between training and test.

## 10.5 Measurements on the device

The [quality measurements record](../research/2026-10-22-quality-measurements.md) holds the method and the results of
QR-05 to QR-08 and QR-10 to QR-12 on the reference iPhone. The
[measurement guide](../operations/measure-quality.md) gives the steps for one session. The development variant logs
the timings, also in its Release build (ADR-022). The production variant logs nothing.

The app has no puzzle pool yet. It generates the puzzle at the level tap, so the QR-12 result includes the
generation. The record holds a first generation time per level, measured on a Mac.

### Tectonic generation on the reference Android phone

This table is the TypeScript generator, which ADR-038 removes. The next section has the Rust generator.

Measured on 2026-12-15 on the OnePlus 6T (ONEPLUS_A6013, Android 11). The build is the development variant in Release, on
Hermes, from the branch of issue 312. `generateTectonic` ran with seeds 1 to 12 for each pair. The time is the
generation alone. The cold start of QR-12 adds the native launch and the home screen, so a pair needs a margin below 2 s.
Each run is the first one after a fresh start, with no warm-up and no second run. The numbers are not verified by a second run.

| Size | Level | Offered | Hit | Median | p95 | Slowest | QR-12 (p95 of 2 s or less) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5 x 4 | Easy | yes | 12/12 | 13 ms | 189 ms | 189 ms | inside |
| 5 x 4 | Medium | yes | 12/12 | 15 ms | 251 ms | 251 ms | inside |
| 5 x 4 | Hard | no | 1/12 | 389 ms | 594 ms | 594 ms | not offered |
| 5 x 4 | Expert | no | 8/12 | 208 ms | 696 ms | 696 ms | not offered |
| 8 x 7 | Easy | yes | 12/12 | 76 ms | 399 ms | 399 ms | inside |
| 8 x 7 | Medium | yes | 12/12 | 92 ms | 418 ms | 418 ms | inside |
| 8 x 7 | Hard | no | 5/12 | 3146 ms | 4081 ms | 4081 ms | not offered |
| 8 x 7 | Expert | yes | 12/12 | 308 ms | 2000 ms | 2000 ms | at the limit, no margin for the launch |
| 11 x 9 | Easy | yes | 12/12 | 223 ms | 920 ms | 920 ms | inside |
| 11 x 9 | Medium | yes | 12/12 | 306 ms | 1000 ms | 1000 ms | inside |
| 11 x 9 | Hard | no | 7/12 | 8866 ms | 12659 ms | 12659 ms | not offered |
| 11 x 9 | Expert | yes | 12/12 | 1038 ms | 2201 ms | 2201 ms | outside |

With 12 seeds the p95 is the slowest seed. The generation of every offered pair except two is under 1 s. Expert at
11 x 9 is outside QR-12 by the generation alone. Expert at 8 x 7 has no margin. Hard misses the bar at 8 x 7 and
11 x 9 and hits 5 and 7 of 12, so it stays off (ADR-036). Off-thread generation (TF-37) hides the wait but does not
shorten it.

### The Rust generator on the reference Android phone

Measured on 2026-12-24 on the OnePlus 6T (Android 11), with [ADR-038](adr/adr-038-rust-tectonic-generator.md) and a
work limit of 900 000 units. The time is the Rust code alone, in a command-line program that `adb shell` runs
(`sweep time` of the crate). The runs were serial, on an idle phone: one puzzle at a time. The time of the app adds
the call through the module and the JSON. The app was not installed for this run, so the time in the app is not
measured. The seeds are 0 to 11.

The generator now runs on up to 4 threads with a work limit of 2 000 000 units (ADR-038 decision 11). The times and
hits below are from before that change. A new phone run must replace them.

Preset settings (maximum region size 5):

| Size | Level | Level hits | Range hits | Slowest | Offered |
| --- | --- | --- | --- | --- | --- |
| 5 x 4 | Easy | 12/12 | 12/12 | 2 ms | yes |
| 5 x 4 | Medium | 12/12 | 10/12 | 25 ms | yes |
| 5 x 4 | Hard | 12/12 | 4/12 | 410 ms | no, range |
| 5 x 4 | Expert | 12/12 | 2/12 | 55 ms | no, range |
| 8 x 7 | Easy | 12/12 | 12/12 | 2 ms | yes |
| 8 x 7 | Medium | 12/12 | 12/12 | 6 ms | yes |
| 8 x 7 | Hard | 12/12 | 11/12 | 210 ms | yes |
| 8 x 7 | Expert | 12/12 | 12/12 | 35 ms | yes |
| 11 x 9 | Easy | 12/12 | 12/12 | 4 ms | yes |
| 11 x 9 | Medium | 12/12 | 12/12 | 4 ms | yes |
| 11 x 9 | Hard | 12/12 | 12/12 | 161 ms | yes |
| 11 x 9 | Expert | 12/12 | 12/12 | 61 ms | yes |

Slow settings of the list, all inside 2 s:

| Setting (rows x cols / maximum region size) | Level | Level hits | Range hits | Slowest |
| --- | --- | --- | --- | --- |
| 25 x 25 / 9 | Hard | 9/12 | 9/12 | 1.82 s |
| 25 x 25 / 8 | Hard | 11/12 | 11/12 | 1.69 s |
| 25 x 25 / 7 | Hard | 12/12 | 12/12 | 1.35 s |
| 25 x 25 / 5 | Hard | 12/12 | 12/12 | 1.16 s |
| 16 x 16 / 9 | Hard | 12/12 | 12/12 | 1.15 s |
| 11 x 9 / 9 | Hard | 9/12 | 9/12 | 1.11 s |
| 8 x 7 / 9 | Hard | 6/12 | 3/12 | 0.96 s |

- The slowest phone time over 12 seeds is 1.85 s (25 x 24 / 8 Hard).
- Over 60 seeds, 23 x 23 / 9 Hard took 1.88 s.
- With three runs in parallel, some settings passed 2 s. The worst time was 2.22 s.
- Over 40 seeds at a limit of 1 000 000 units, 25 x 24 / 9 Hard took 1.96 s. That is why the limit is 900 000.
- Over 100 seeds without a limit, the slowest Expert puzzle took 1.67 s (25 x 25 / 5). 25 x 12 took 0.38 s and
  21 x 22 took 1.03 s, both at maximum region size 5. The first carve and the grade have no work limit.
- One work unit takes a different time for each size: from 430 to 2 000 units in 1 ms.
- The 20 fixed requests of `hashes.json` gave the fixed puzzles on the phone. A test program of the crate ran them.
