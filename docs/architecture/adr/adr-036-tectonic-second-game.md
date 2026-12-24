---
status: DRAFT
---

# ADR-036: Tectonic as the second game

| Field   | Value      |
| ------- | ---------- |
| Project | Sudoku     |
| Status  | Proposed   |
| Date    | 2026-12-15 |
| Contact | Felix      |

## Context

The app plays one game. A second puzzle, Tectonic (also called Suguru), reuses the camera, the history, the stats and
the themes. A Tectonic grid has regions of 1 to 9 cells. A region of size n holds each digit from 1 to n once. Two
cells that touch, also on the diagonal, never hold the same digit.

Several accepted decisions assume one game and a 9 × 9 grid. A Python study (spike 2, Mac, 12 puzzles per size and
level) showed the generator reaches Easy, Medium and Expert at every size. It reached Hard 0 of 12 at 5 × 4, 4 of 12
at 8 × 7 and 6 of 12 at 11 × 9. The numbers say nothing about the speed on a phone.

The [Tectonic concept](../00-concepts/tectonic.md) holds the requirements TF-01 to TF-100 of this decision.

## Alternatives Evaluated

| Option | For | Against |
| --- | --- | --- |
| **One app, a slider on Home, one `@sudoku/core` with folders `common/`, `sudoku/`, `tectonic/`** | One build, shared history, stats and themes | The Sudoku code moves once |
| A second app | No risk for Sudoku | Two builds. No shared streak. Double the upkeep |
| One scanner for both games | Less code | The Sudoku scanner gets risky changes. The two grids differ (lattice, walls, size) |
| Upload Tectonic scans like Sudoku scans | Training data | No model trains on them. It widens the privacy scope |

## Decision

1. **Scope.** The app has two games: Sudoku and Tectonic. Home has a Sudoku | Tectonic slider. The app keeps the
   last choice. The first launch shows Sudoku. One live game exists per game type.
2. **Level rule.** The level of a puzzle is the level of the hardest technique that a human-style solver needs. The
   levels are Easy, Medium, Hard and Expert. Tectonic has six techniques: naked single, hidden single, shared
   neighbour, naked subset, hidden subset and trial and error. Trial and error goes one step deep and is Expert.
   The identity of a puzzle is seed, rows, cols, level and maximum region size. There is no generator version.
   The default maximum region size is 5, or 6 when a side is over 12.
3. **Sizes and pairs.** The sizes (rows × columns) are Small 5 × 4, Medium 8 × 7 and Large 11 × 9. A scan keeps the size
   that it finds. The largest region has at most 9 cells. The pairs of size and level start as follows:

   | Size | Easy | Medium | Hard | Expert |
   | --- | --- | --- | --- | --- |
   | 5 × 4 | yes | yes | no (decided) | no, until proven |
   | 8 × 7 | yes | yes | not yet proven | yes |
   | 11 × 9 | yes | yes | not yet proven | yes |

   Hard is on only where the improved generator hits Hard in at least 10 of 12 puzzles, inside QR-12, where the cold start includes generation until the pool of ADR-011 exists, measured on the Android reference device.
   The bar of 10 of 12 is a proposal of the plan.

   Home shows four Tectonic buttons: Small (5 × 4), Medium (8 × 7), Large (11 × 9) and Custom. A size button opens a
   sheet with the allowed levels of that size. One tap starts the game. Custom lets the player choose rows and columns
   from 2 to 25, a maximum region size from 4 to 9, and any of the four levels. A grid over 64 cells starts at a maximum
   region size of 5. With size 4, the generator can block the app for minutes on such a grid. A saved game or a history
   entry with size 4 on a large grid still loads and counts. New puzzle then uses 5. A generated game is a **preset game**
   when its rows, columns and maximum region size match Small, Medium or Large (maximum 5) and its real level is
   offered for that size. The settings decide, not the button. Every other generated game is a **custom game**.
   Custom games show in History and count for the day streak. They do not count for best times, win rate or games
   played. The sync contract adds an optional `maxRegionSize` field so another device classifies them correctly.

   Result of issue 311. Every number is from a desktop with Node, not from the phone. The plain carve uses 30
   attempts. On seeds 1 to 12, Hard hits 5 of 12 at 8 × 7 and 7 of 12 at 11 × 9. On seeds 1 to 50, it hits 22 of 50 at
   8 × 7 (median 211 ms, p95 310 ms) and 39 of 50 at 11 × 9 (median 383 ms, p95 858 ms). The bar is not met.
   Seeds 1 to 12 is a small sample.

   The cause is that few puzzles need a subset technique. A plain carve gives a Hard puzzle in about 2 of 100 carves at
   8 × 7 and about 5 of 100 at 11 × 9. A hit rate of 10 of 12 then needs about 100 to 150 attempts at 8 × 7 and about
   35 to 40 attempts at 11 × 9. A carve that first reaches the Medium minimum, a one-given swap, a larger region limit
   and a fill back from an Expert carve did not help. The grades come from issue 308 and did not change.

   A second attempt tried guided carves and swaps. All numbers are desktop Node, seeds 1 to 12.
   - A guided carve keeps, from a sample of removals, the one that stalls the Medium solver earliest. It hits 8 of 12 at
     8 × 7 (median 737 ms) and 10 of 12 at 11 × 9 (median 1197 ms).
   - A targeted swap removes one given and adds one open cell where the solver stalls. It hits 10 of 12 at 8 × 7
     (p95 513 ms) and 12 of 12 at 11 × 9 (p95 1710 ms).
   - The same swap only after a subset step hits 8 of 12 at 8 × 7 (p95 398 ms) and 11 of 12 at 11 × 9 (p95 1097 ms).
   - Any swap of up to 3 cells is the best variant. The code of these variants is not kept.

   The bar is QR-12: 2 s or less on the reference device (the OnePlus 6T). A desktop is faster than the phone. A
   desktop p95 of 513 ms at 8 × 7 and 1710 ms at 11 × 9 leaves little or no room. Hard stays off until issue 312 times
   a swap variant on the phone. This is a judgement call. It is not a proof that no variant passes. A faster check is a
   lead for later: a puzzle is Hard exactly when the Hard techniques solve it and the Medium techniques do not. That
   check skips trial and error.
4. **Generator miss.** The rule is the same as for Sudoku (ADR-011). When the puzzle is too hard, the generator
   reveals givens. When it is too easy, the generator takes the nearest lower level and shows the real level. The
   generator always returns a puzzle once a layout exists. A layout can fail. The generator then retries up to 20 times
   in each attempt. When every try fails, `generate` throws a RangeError. Measured per single try over 200 seeds: 2
   failures at 5 × 4, 6 at 8 × 7 and 0 at 11 × 9. With the retries, no throw occurred at the offered sizes.
5. **Separate scanners.** The Sudoku scanner files stay as they are. A new `scanner/tectonic/` reads the lattice,
   the digits and the region walls. Both scanners are exported only through `scanner/index.ts` (SUD-05). The scan
   is graded with the Tectonic grader. A puzzle without a technique solution (not solvable by technique) is Expert. A scan never counts for a
   best time.
6. **No upload.** A Tectonic scan, its photo and its cells never leave the device (SUD-02). The scan upload and the
   labelling app stay Sudoku only (ADR-030).
7. **Amendments.** This ADR amends ADR-004 (the lattice), ADR-011 (the level rule for two games), ADR-013
   (Tectonic fixtures and the privacy labels) and ADR-020 (the walls in the model input). Each of the four has an
   amendment section that links here, as for ADR-030 and ADR-003. These are additive amendments. No old decision is replaced, so nothing is superseded.
8. **One barrel.** `@sudoku/core` keeps the one `.` export, `src/index.ts`. The app imports stay the same. The folder rule is a dependency-cruiser rule on the files, not on the exports. `MAX_MISTAKES`, `UNDO_LIMIT`, the level list, the seeded random, the clock format and the stats helpers live in `common/`.

## Consequences

- The Sudoku files do not change in their behaviour. The scanner of Sudoku keeps working.
- The app offers only the proven pairs. Since amendment 2026-12-24 (b), every level is on at every preset size.
- The generator port needs a timing task on a device. The Python numbers do not count for Hermes.
- The history, the stats and the sync contract get a `game` field and an optional `maxRegionSize` field. Other issues of the epic decide the details.
- Android is the device for the build. iOS is verified only in CI.
- QR-12 needs a named Android reference device.

## Reassessment Triggers

- The generator does not meet the Hard hit target on the phone. Then Hard stays off at that size.
- A Tectonic model needs its own training data. Then reconsider the upload of Tectonic scans, with a new ADR.
- The timing on a device fails QR-12. Then reconsider the sizes or add a pool.

## Other amendments and checks

The ADRs and constraints below got an additive amendment section of 2026-12-15, as in decision 7: ADR-007, 008, 010,
018, 022, 029, 030 and 032. TC-1 and F-13 changed in place. The other items were only checked.

| Item | Result |
| --- | --- |
| TC-1, F-13 | Amended. Android is the local build and test platform. iOS runs through CI. F-13 is Must |
| SUD-03 | Amended in ADR-008. Both game folders avoid the scanner |
| SUD-02, 04, 05 | No change. A Tectonic photo stays on the device (point 6). `@sudoku/core` keeps no I/O in `common/`, `sudoku/` and `tectonic/`. Both scanners use the one entry `scanner/index.ts` (point 5) |
| ADR-006 | No change. Both games use the one model. A second model would put QR-13 (1 MB) at risk |
| ADR-014 | No change. The effects get the lock-on progress and the lock time only |
| ADR-019 | No change. Lock-on follows a tracked 4-corner quad. The grid shape does not matter |
| ADR-015, 021, 025, 026 | No change. Region tints are new tokens in the existing tiers (a later issue) |
| ADR-016 | Amended. The text "iOS only" no longer holds. The Tectonic routes follow the same rules (thin route files, URL-string params) |
| ADR-024 | No change. The splash does not show a game |
| ADR-031 | No change. A Tectonic display grid has at most 99 cells (11 × 9), more than 81. Measure it when it is built |
| ADR-033 | No change. Tectonic texts need an English and a Dutch entry. Their ids start with `tectonic.` |
| ADR-012 | One-game rule found. Decision 2 ("One game in progress") becomes one game per game type. Storage migration issue #313 amends it |
| ADR-023 | One-game rule found. Best time and stats take a `game` argument. The stats issue #318 amends it (best time per game, level and size) |
| ADR-028 | One-game rule found. The sync record has no `game` field. The API issue #316 amends it |

## Amendment 2026-12-24: Rust generates the puzzles

[ADR-038](adr-038-rust-tectonic-generator.md) moves puzzle generation to Rust. The sizes, the pairs, the preset rule
and the scanner of this ADR stay.

- Decision 2: the same identity gives the same puzzle. The puzzles differ from those of the TypeScript generator.
- Decision 4: the generator never carves above the requested level, so it reveals no givens. When no attempt reaches
  the level, it gives the puzzle of the nearest lower level and shows the real level.
- Decision 4: ADR-038 decision 11 gives the attempt and work limits. Each attempt has at most 20 layout tries. The
  generator gives an error when no layout succeeds.
- The result of issue 311 in decision 3 is about the TypeScript generator. A new run on the phone decides the Hard
  pairs.

## Amendment 2026-12-24 (b): every level at every preset size

The phone times of the Rust generator replace the pairs of decision 3 ([ADR-038](adr-038-rust-tectonic-generator.md)).

| Size | Easy | Medium | Hard | Expert |
| --- | --- | --- | --- | --- |
| 5 × 4 | yes | yes | yes | yes |
| 8 × 7 | yes | yes | yes | yes |
| 11 × 9 | yes | yes | yes | yes |

Each pair has 12 of 12 level hits and 12 of 12 range hits on the phone. The slowest of 12 seeds takes 1.04 s (5 × 4
Hard). Over 100 seeds on a computer, each Hard and Expert pair has 100 level hits and at least 93 range hits.
The [quality record](../10-quality-requirements.md#105-measurements-on-the-device) holds the times.

A preset game follows from its settings and its real level (decision 3). So an existing custom Hard or Expert game at a
preset size, with maximum region size 5, is now a preset game. It counts for best times, win rate and games played.

## Amendment 2026-12-24 (c): the Custom sheet shows a board preview

The first Custom sheet showed a plain box that the player dragged. It did not show what the choices give. The developer
approved a web mockup and asked for it in the design system. Decision 3 keeps its sizes and limits.

1. **Board preview.** The sheet shows the chosen rows and columns as a board with areas, without digits. It uses the
   region tints and the grid lines of the game board. The board sits in the middle and grows from its middle.
2. **Resize.** A square handle at the bottom-right corner resizes the board. A small grid takes more room per cell than
   a large one. Buttons change the rows and the columns by one. A tap on a number still lets the player type it.
3. **Example areas.** The areas are random. They are not the areas of the puzzle. The preview does not call the generator.
4. **Wave.** After a pause, the areas appear as a wave from the middle. New background cells appear at once, with a short
   fade. With Reduce Motion, the areas cross-fade.
5. **One canvas.** The preview draws on one Skia canvas on the UI thread. It makes no view for a cell. The display grid
   of ADR-037 uses views, but a board that changes size on each drag step is too slow with views.
6. **Controls.** The area size and the difficulty are segmented controls. An area size below the minimum of the grid is
   disabled.

## Amendment 2026-12-24 (d): custom grids up to 50 x 50

The developer asked for larger custom puzzles. It replaces the upper limit of 25 in decision 3.

1. **Limits.** Rows and columns are 2 to 50 on the Custom sheet and in the generator. A grid over 64 cells still starts
   at a maximum region size of 5.
2. **Time.** A grid with a side over 25 has no time target ([ADR-038](adr-038-rust-tectonic-generator.md)).
3. **Preview.** The board preview fills its box at 50 cells. Its size curve changes, so that a small grid keeps about
   the same size as before. A drag near 50 cells moves about one cell for each point.
4. **Sync.** A history entry holds 1 to 50 rows and columns. Deploy the backend before an app with this limit. The old
   API refuses a whole sync call that holds an entry with more than 32 rows or columns.
5. **Zoom.** The maximum scale of the camera is now 8, so that a cell of a large grid can reach 56 pt.
