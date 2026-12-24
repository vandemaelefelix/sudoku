---
status: DRAFT
concept: tectonic
---

# Tectonic

## Why

Tectonic is the second game of the app (ADR-036). The player gets a second puzzle that needs the same tools: play, hints, a scan and statistics. This concept holds the requirements of the game, so that every issue of the epic can point to one table. Chapter 01 holds only the four top rows F-17 to F-20.

The first reader is a person who builds one slice. The table tells that person what the slice must do and how to check it.

## What

Tectonic is a grid of **regions**. A region of size n holds each digit 1 to n once. Cells that touch, also on the diagonal, never hold the same digit. Thick **walls** mark the edge of a region.

The app offers three **sizes** (rows × columns): Small 5 × 4, Medium 8 × 7 and Large 11 × 9. The level is the hardest technique that the solver needs. Six techniques exist. Trial and error is Expert. The app offers only the **pairs** of size and level that are proven (ADR-036).

The app keeps one live game for each **game type**. The home screen has a Sudoku | Tectonic slider. A separate Tectonic scanner reads a printed puzzle. It never uploads a photo (SUD-02).

```mermaid
flowchart LR
    Home["Home slider<br>Sudoku | Tectonic"] --> Pick["Size, level and<br>Custom picker"]
    Home --> Scan["Tectonic scanner"]
    Pick --> Gen["Generator<br>(Rust module)"]
    Gen --> Play["Play screen<br>notes, assists, hints"]
    Scan --> Fix["Correction<br>digits and walls"]
    Fix --> Gate["Play gate<br>checkPlay, four blocks"]
    Gate --> Play
    Play --> Save[("Live game<br>per game type")]
    Play --> Hist[("game_history<br>game, rows, cols")]
    Hist --> Stats["Stats per game"]
    Hist --> Sync["History sync"]
```

### Requirements

Priority is MUST unless the text starts with "(Should)". The slice column names the issue that builds the row. "A" marks a value that the developer must confirm.

#### Home and game switch

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-01 | The home screen shows a Sudoku \| Tectonic slider at the top | Open home. The slider shows two sides | #320 |
| TF-02 | The app remembers the last selected side after a restart | Select Tectonic. Kill the app. Open it. Tectonic is selected | #320 |
| TF-03 | The app selects Sudoku on the first launch | Clear the app state. Open home. Sudoku is selected | #320 |
| TF-04 | The app keeps one live game per game type | Start one game of each type. Both resume | #314 |
| TF-05 | Continue opens the live game of the selected side | With both live, select each side. Continue opens that side | #320 |
| TF-06 | A new game asks for confirmation only when it replaces the live game of the same type | Start a Tectonic game over a live Tectonic game. The prompt names Tectonic. The live Sudoku game stays | #320, #323 |
| TF-07 | The level buttons, the stats card and the scan link act on the selected side | Switch the side. The levels, the card and the scan target change | #320, #330, #338 |
| TF-08 | The Tectonic side shows Small, Medium, Large and Custom. A size button opens a sheet with only the proven levels of that size; one tap starts the game. Custom opens a sheet for rows (2 to 25), cols (2 to 25), maximum region size (4 to 9, from 5 on a grid over 64 cells) and level | Tap Small. Only Easy and Medium show. Tap Custom. The drag grid, region shape, level bars and Start show | #323 |
| TF-09 | The Tectonic play route is `/tectonic` (A: name). `/game` stays Sudoku. The scan route reads the selected side and starts the matching scan flow | Open the scan link on each side. The matching camera opens. The Sudoku scan test passes unchanged | #322, #338 |

#### Play screen

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-10 | The board draws region borders and region tints on a rows × cols grid | Every region has a border. No two touching regions share a tint | #322 |
| TF-11 | The keypad shows the digits 1 to the largest region size of the puzzle | A puzzle with largest region 5 shows 5 keys | #322 |
| TF-12 | A placed digit that differs from the solution counts as a mistake (the Sudoku rule) | Place a wrong digit. The counter rises. Place a right digit. It does not | #322 |
| TF-13 | The game offers undo, erase, a timer, pause and a mistake counter | Each control works. Pause hides the board | #322 |
| TF-14 | The game uses the Sudoku limits `MAX_MISTAKES` and `UNDO_LIMIT`. At the mistake limit the game over sheet shows | Make the maximum mistakes. The sheet shows. The constants are shared | #322, #329 |
| TF-15 | The game highlights a repeated digit in a region or between touching cells | Place a repeat. The hatch shows on both cells | #322 |
| TF-16 | (Should) The keypad marks a digit complete when every region that can hold it has it | Fill all 3s. The 3 key shows complete | #326 |
| TF-17 | (Should) The game pulses a region when the player completes it | Fill a region. It pulses | #326 |
| TF-18 | The game shows a finish card with the result, time, level and size | Win a game. The card shows level and size | #329 |

#### Notes and assists

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-19 | A note offers the candidates 1 to the region size of that cell | In a size 3 region, notes 4 and up are not offered | #324 |
| TF-20 | The game does not fill notes by itself | Open a new game. All notes are empty | #324 |
| TF-21 | The assists shade the region, the 8 neighbours and the same number | Select a cell. The three groups shade | #325 |
| TF-22 | The Tectonic assists use their own settings key. The Sudoku key `game.assists` does not change | Change the Tectonic setting. The Sudoku setting stays | #325 |
| TF-23 | (Should) The assists section of the settings screen has a Tectonic tab with a preview | Open the tab. The preview reacts to the toggles | #325 |

#### Hints and Learn

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-24 | The hint names the easiest technique that applies, among the six Tectonic techniques | A fixture board gives the expected technique | #309, #327 |
| TF-25 | The hint uses four rungs: look, technique, why, answer (ADR-032). Trial and error shows the answer rung only | Ask for a hint on a trial and error board. Only the answer shows. On a single, four rungs show | #327 |
| TF-26 | Tectonic technique ids, hint texts and Learn routes are separate from the Sudoku ids (`tectonic.technique.*`, `/tectonic/techniques/[id]`) | No Sudoku id is reused. Routes resolve | #309, #327, #328 |
| TF-27 | The app gives one Learn list per game, opened from the selected side | Select each side. The Learn list changes | #328 |
| TF-28 | (Should) A Learn page shows the definition and an example on a small layout | Open each of the six pages. An example draws | #328 |
| TF-29 | The solver solves every Tectonic puzzle that has a unique solution, generated or scanned | The solver passes the parity fixtures | #307 |
| TF-30 | Every hint text exists in en and nl | `just lint` passes | #327, #331 |

#### Generation, levels and sizes

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-31 | The level of a puzzle is the hardest technique that the solver needs: Easy, Medium, Hard or Expert | The grader returns the expected level on fixtures | #308 |
| TF-32 | Trial and error makes a puzzle Expert | A fixture that needs it grades Expert | #308 |
| TF-33 | The preset level sheets offer only the proven (size, level) pairs. Easy and Medium at every size, Hard and Expert at 8 × 7 and 11 × 9 (ADR-038). No Hard and no Expert at 5 × 4: the phone times miss the range bar. Custom accepts any pair and uses the generator miss rule (TF-35) | The level sheet (TF-08) shows no unproven pair. Custom can ask for Hard or 5 × 4 Expert | #323 |
| TF-34 | Each generated puzzle has one solution | Spike 2: 144 of 144 sampled puzzles were unique. A TypeScript test repeats this | #310 |
| TF-35 | If the generator misses the level, it gives the puzzle of the nearest lower level and shows the real level. It never carves above the requested level. A level miss is not a failure. Generation gives an error only when no layout succeeds (ADR-036) | Force an easy miss. A puzzle starts. The finish card shows the real level | #310, #477 |
| TF-36 | A generated board is playable in 2 s or less (QR-12) on the reference device, for every setting that the player can pick (ADR-038). Until the pool exists, the time includes generation | Time the list of settings of ADR-038 on the device | #312, #477 |
| TF-37 | The generator does not block the UI. It runs off the JS thread | The loading grid moves during generation | #310, #477 |
| TF-38 | The generator is improved for Hard. Spike 2 hit rate for Hard: 0 of 12 at 5 × 4, 4 of 12 at 8 × 7, 6 of 12 at 11 × 9. Pass bar: at least 10 of 12 level hits at each size that offers Hard, inside TF-36. The result of #311 is about the old TypeScript generator. The phone run of the Rust generator passes at 8 × 7 and 11 × 9, and Hard is on there. Hard stays off at 5 × 4 | Run the Rust generator on the phone. The table meets the bar | #311, #477 |
| TF-39 | The Rust generator is timed on the reference device. Times on a computer do not count | A timing table per setting from the device | #312, #477 |
| TF-40 | (Should) The same seed, rows, cols, level and maximum region size give the same puzzle on Android, iOS and WebAssembly. No generator version exists | The hashes of 20 fixed requests match on each target | #310, #477 |
| TF-41 | (Should) The Python and TypeScript graders agree on the parity fixtures | The parity test passes | #308, #310 |

#### Scan

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-42 | The camera draws a live outline of a Tectonic grid, with a visible lock-on (ADR-019) | Point at a puzzle. The outline appears in 300 ms or less | #332 |
| TF-43 | The scan finds the lattice, so it supports any rows × cols | Fixtures of different sizes scan | #332 |
| TF-44 | The scan reads the region borders into regions | A fixture gives the expected regions | #334 |
| TF-45 | The scan reads each printed or handwritten digit in padded batches of 81 cells | The digit bar of TF-46 is met | #333 |
| TF-46 | Digit bar. After the confidence gate and the correction step, a scan needs at most 2 corrections on average. At least 80 % of fixture scans are playable after correction. The rate of scans with all digits right is only reported | Run the fixture set. Report corrections per scan, the playable share and the all-right share | #339 |
| TF-47 | A test shows that the model reads digits next to the thick Tectonic walls (ADR-020: full 64 × 64 cell with grid lines) | Wall cells do not lose accuracy | #333 |
| TF-48 | (Should) The app animates the move from the photo to the flattened board, with digits filling in | The animation runs on a fixture | #335 |
| TF-49 | The correction screen lets the player fix a digit and choose given or mine. It has the bar, the panel, the check flow and the dev menu of the Sudoku scan. The panel counts the unsure cells and edges together. The check shows a crop of the paper at the cell or the edge. A cell opens on the pad with the read highlighted. An edge opens on Thin and Thick with the read highlighted. A tap on the highlighted choice keeps the item | Edit a cell. The board updates. Answer the check of a cell and of an edge | #336 |
| TF-50 | The player taps an edge to select it. The panel then shows the buttons Thin and Thick, and the button sets the edge. A tap on the selected edge, on a cell or on the close button deselects it. After each change the app checks only that regions stay connected and that no region has more than 9 cells. It does not run the solver per tap. The panel shows the first issue and blocks Play. The summary offers a Suggested fix for a broken layout, and when only a digit is too big for its region. The fix is the smallest set of edge flips (at most 3) that mends it, ranked by the scan confidence. It never flips an edge that the player set or confirmed. Apply flips them as one edit | Select an edge and set it to a wall that splits a region wrongly. The panel flags it. No solver call per tap. Merge two regions by one weak wall. The summary suggests that wall, and Apply mends the layout | #336 |
| TF-51 | The Play gate uses the four blocks of `checkPlay`: conflict, full, none, several. It checks uniqueness there only. It checks conflicts among the printed digits before `full`, so a full grid with a wrong entry reaches the check. A full grid shows "Grid is full" and "Check the grid". `verifyTectonic` trusts the printed digits and judges the handwritten digits: solved, wrong (conflict fill and solution digit in the corner) or clash (conflict fill on the conflicting cells). The button stays off while two printed digits conflict or while the layout is invalid. After the first check, each edit updates the result, and an empty cell brings back Play and Solve. A solved grid shows the title "Solved", the solved pulse, the success haptic, and Scan another and Home. On a grid that is not full, each block shows its reason in the panel, and Solve shows the solution | One fixture per block cannot start. A full scan checks solved, wrong and clash | #337, #459 |
| TF-52 | The app grades a scan. A puzzle that no technique solves is Expert | A fixture grades as expected | #337 |
| TF-53 | A scan never counts for best time | Win a scanned game. No best time changes | #329, #337 |
| TF-54 | A scan plays at any size whose largest region is 9 or less | A region of 10 cells is refused with a reason | #337 |
| TF-55 | The app offers no manual puzzle entry in either game | No entry screen exists | #337 |
| TF-56 | A Tectonic scan makes no network request and does not call `scanShare` (SUD-02) | Network inspection shows none. A test proves no call | #338 |
| TF-57 | The Sudoku scanner files, the upload setting, `/v1/scans` and `scan-contract` stay Sudoku only and unchanged | The Sudoku scan tests pass untouched | #338 |
| TF-58 | The Tectonic scanner loads the model on Android like the Sudoku scanner | A scan runs on an Android build | #332 |
| TF-59 | (Should) A failed scan shows a reason and a retry | Scan a blank page. A panel shows | #338 |
| TF-60 | (Should) The Tectonic scan keeps the smoothness targets of the Sudoku scan, measured on the reference device | Measure corner jitter and lock-on time | #339 |

#### Persistence and resume

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-61 | The app saves the live game after each move, per game, with its layout | Kill the app mid-puzzle. It resumes at the last move, with the timer | #314 |
| TF-62 | The saved game has a type and a version for each game | A Tectonic row cannot load as Sudoku | #314 |
| TF-63 | Migration 6 keeps every existing row, including `owner_id` and `pushed_at`. It adds `game TEXT NOT NULL DEFAULT 'sudoku'`, `rows` and `cols`. No CHECK value changes | A seeded version 5 database migrates. Every row matches | #313 |
| TF-64 | Migration 6 drops and recreates the indexes `game_history_owner` and `game_history_best_time` with `game`. It adds `game` to `game_in_progress`. The slice verifies that nothing more is needed there | The index list matches. The live row loads | #313 |
| TF-65 | `PuzzleRepository.start()` soft-deletes and records as abandoned only the live row of the same game. `current()` takes a game | Start a Tectonic game with a live Sudoku game. The Sudoku row stays live | #314 |
| TF-66 | `memoryStorage.ts` and `memoryStats.ts` follow the same contract, with the game filter. The contract suite runs on all implementations | The suite passes on SQLite and memory | #314 |
| TF-67 | Storage and the typed saved game exist before the Tectonic UI ships | The slice order holds | #314 |
| TF-68 | The whole game works offline | Airplane mode. Play, hint, scan | #322 |

#### History, sync and stats

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-69 | One `game_history` table holds both games, with `game`, `rows` and `cols` | Insert a row of each game. Read both | #313 |
| TF-70 | The sync contract carries `game` (default `sudoku`), `rows`, `cols` and optional `maxRegionSize` (nullable, default `null`). `schemaVersion` stays 1 | A Sudoku entry without `game` parses as Sudoku. An old entry without `maxRegionSize` parses with `null` | #315 |
| TF-71 | A round-trip test proves that `game`, `rows` and `cols` survive push and pull | The test passes against the API | #316 |
| TF-72 | A test parses a Tectonic entry with the old contract, so the stripping risk is explicit | The test shows which fields the old parser drops | #315 |
| TF-73 | The API deploys before the app | The release checklist orders it | #316 |
| TF-74 | One test compares the level list in all eight places: core `level.ts`, both SQL CHECKs, `historyEntry.ts`, `storage.types.ts`, `openapi.yaml` with `api.zod.ts`, the best-time source union, and `mobile/e2e/levels.yaml` with `describeStats.testkit.ts` | The test fails when one place changes alone | #317 |
| TF-75 | Every stats query takes a `game` argument | The type does not compile without it. A mixed-row test passes | #318 |
| TF-76 | The best time is per (game, level, size) for preset games. Custom games do not count for best times, win rate or games played | Win two sizes. Two best times show. Win a custom game. Neither best times nor played count change | #318 |
| TF-77 | A game with hints never counts for best time (`countsForBestTime`). The SQL rule matches | Win with one hint. No best time changes | #318 |
| TF-78 | The streak counts a day with a win in either game, including custom games | Win one game each day. The streak grows | #318 |
| TF-79 | (Should) The finish card shows the best time for the same level and size | Beat a time. The card says so | #329 |
| TF-80 | The stats screen shows the selected game | Switch the side. The numbers change | #330 |
| TF-81 | (Should) History seeding for tests holds `rows` and `cols` for Tectonic. It holds no generator version | The seed helper sets them | #315 |
| TF-82 | (Should) ResetStats resets per game or all. The next sync soft-deletes the rows | Reset one game. The other stays. The next sync soft-deletes | #319 |

#### Settings, themes, i18n, accessibility, privacy

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-83 | Tectonic uses the current themes and appearances | Switch each. The game recolours | #321 |
| TF-84 | Region tints are new theme tokens in every theme and appearance | Each theme defines them | #321 |
| TF-85 | A contrast test covers tint against digit, note and selection in all colourways | The test passes | #321 |
| TF-86 | Every Tectonic text exists in en and nl | `just lint` passes | #331 |
| TF-87 | The cell label names the region and its size | A screen reader reads it | #322, #331 |
| TF-88 | (Should) Tectonic reuses the haptics, language and account settings | One setting each | #325 |
| TF-89 | `docs/privacy/privacy-policy.md` says that a Tectonic scan never leaves the device. The section "Scans that help improve the app" covers Sudoku only | The policy has the statement before the release | #340 |

#### Platform and quality

| ID | Requirement | Acceptance check | Slice |
| --- | --- | --- | --- |
| TF-90 | The app builds and tests on Android on the Windows dev machine | `just` recipes run there | #304 |
| TF-91 | An Android e2e recipe exists. The `e2e` recipe uses `xcrun` only. The plan says if Android CI is added (ADR-010) | `just` runs a Maestro flow on an Android emulator | #304 |
| TF-92 | iOS keeps working. The iOS workflows run only on native-path changes, by manual dispatch or with the label `run: e2e` | The iOS build is green on the slice pull requests that need it | #304 |
| TF-93 | TC-1 is amended: Android local build and test, iOS through CI. The priority of F-13 rises with it | The ADR is accepted | #302 |
| TF-94 | A reference device for Android is named. The measurements of QR-05 to QR-08 and QR-10 to QR-12 say how they run there | [The measurement guide](../../operations/measure-quality.md) has an Android section with the steps | #304 |
| TF-95 | The rename `game` to `sudoku` keeps the route `/game`, the key `game.assists` and every testID | The e2e flows pass unchanged | #306 |
| TF-96 | The cruiser rules fail on a deliberate cross import. The module count is pinned | The canary fails, then is removed | #305, #306 |
| TF-97 | The Sudoku e2e flows find Sudoku as the default side after `clearState` | `levels.yaml` passes | #320 |
| TF-98 | (Should) The Tectonic e2e flows use `tectonic-*` testIDs and their own finish count | The flow plays a small puzzle to the end | #341 |
| TF-99 | The app builds for Hermes (ES2022) | The bundle step passes | #322, #332 |
| TF-100 | Research photos stay out of git (SUD-08) | The repository has none | all |

## Open questions

| Question | Decided by |
| --- | --- |
| True digit accuracy on Tectonic photos: verify the 50 draft files and label about 100 more photos | #342 |
| Which Android device is the reference device, and how does the guide measure on it? | #304 |
| Which sizes ship Hard? 8 × 7 and 11 × 9 (TF-38). 5 × 4 misses the range bar: does the developer want a lower bar for it (ADR-038, decision 8)? | #477 |
| The route name `/tectonic` (TF-09) | The developer, in #322 |
| The app name and icon stay "Sudoku" for now | A later change in `app.json` |

## Constraints

| ID | Constraint |
| --- | --- |
| SUD-02 | Camera frames and cell images MUST NOT leave the device. A Tectonic scan never uploads (ADR-036). |
| SUD-03 | A game folder (`sudoku/`, `tectonic/`) MUST NOT depend on the scanner. |
| SUD-04 | `@sudoku/core` MUST NOT depend on React Native, Expo or any I/O. |
| SUD-05 | The app MUST reach the scanner only through `src/scanner/index.ts`. |
| SUD-08 | Training images and private fixtures MUST NOT be committed. |
