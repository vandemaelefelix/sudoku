# Tectonic PR stack

One branch per issue of the epic #300 (Tectonic as the second game). Each PR has the branch above it as its base.

| Order | Branch | Base | Issue | PR | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | `docs/301-tectonic-adr` | `develop` | #301 | #343 | Draft |
| 2 | `docs/302-amend-the-remaining-adrs-and` | `docs/301-tectonic-adr` | #302 | | |
| 3 | `docs/303-add-the-tectonic-concept-file` | `docs/302-amend-the-remaining-adrs-and` | #303 | #345 | Open |
| 4 | `chore/304-add-an-android-e2e-recipe` | `docs/303-add-the-tectonic-concept-file` | #304 | #346 | Open |
| 5 | `chore/305-split-core-into-common-sudoku` | `chore/304-add-an-android-e2e-recipe` | #305 | #347 | Open |
| 6 | `chore/306-rename-game-to-sudoku` | `chore/305-split-core-into-common-sudoku` | #306 | #348 | Open |
| 7 | `feat/307-add-the-tectonic-rules-layout` | `chore/306-rename-game-to-sudoku` | #307 | #349 | Open |
| 8 | `feat/308-add-the-six-tectonic-techniques` | `feat/307-add-the-tectonic-rules-layout` | #308 | #350 | Open |
| 9 | `feat/309-add-the-tectonic-hint-engine` | `feat/308-add-the-six-tectonic-techniques` | #309 | #351 | Open |
| 10 | `feat/310-port-the-tectonic-generator-to` | `feat/309-add-the-tectonic-hint-engine` | #310 | #352 | Open |
| 11 | `feat/311-improve-hard-targeting-in-the` | `feat/310-port-the-tectonic-generator-to` | #311 | #353 | Open |
| 12 | `chore/312-time-the-tectonic-generator-on` | `feat/311-improve-hard-targeting-in-the` | #312 | | Deferred: needs the phone; will stack on top later |
| 13 | `feat/313-add-storage-migration-6-with` | `feat/311-improve-hard-targeting-in-the` | #313 | #354 | Open. The base is #311, because #312 is deferred |
| 14 | `feat/314-filter-puzzlerepository-and-the-memory` | `feat/313-add-storage-migration-6-with` | #314 | #355 | Open |
| 15 | `feat/315-add-game-rows-and-cols` | `feat/314-filter-puzzlerepository-and-the-memory` | #315 | #356 | Open |
<<<<<<< HEAD
<<<<<<< HEAD
| 16 | `feat/316-update-the-api-for-the` | `feat/315-add-game-rows-and-cols` | #316 | #357 | Open |
| 17 | `chore/317-add-one-test-that-compares` | `feat/316-update-the-api-for-the` | #317 | | |
=======
| 16 | `feat/316-update-the-api-for-the` | `feat/315-add-game-rows-and-cols` | #316 | | Pushed (fbd0b8b). PR not opened: auto mode denied the commit/push/PR of the review fixes. Fixes saved in C:\src\tectonic-plan\pending-316-review-fixes.patch and git stash. Needs the developer. |
| 17 | `chore/317-add-one-test-that-compares` | `feat/316-update-the-api-for-the` | #317 | | Pushed. PR not opened (the base has no PR yet). |
>>>>>>> af82eb1 (chore: compare the level list in seven places with one test (#317))
=======
| 16 | `feat/316-update-the-api-for-the` | `feat/315-add-game-rows-and-cols` | #316 | #357 | Open |
| 17 | `chore/317-add-one-test-that-compares` | `feat/316-update-the-api-for-the` | #317 | #358 | Open |
>>>>>>> 7be5105 (docs: record PRs 357 and 358 in the stack table (#317))
| 18 | `feat/318-give-every-stats-query-a` | `chore/317-add-one-test-that-compares` | #318 | | |
| 19 | `feat/319-reset-stats-per-game-or` | `feat/318-give-every-stats-query-a` | #319 | | |
| 20 | `feat/320-add-the-sudoku-tectonic-slider` | `feat/319-reset-stats-per-game-or` | #320 | | |
| 21 | `feat/321-add-region-tint-tokens-to` | `feat/320-add-the-sudoku-tectonic-slider` | #321 | | |
| 22 | `feat/322-add-the-tectonic-play-screen` | `feat/321-add-region-tint-tokens-to` | #322 | | |
| 23 | `feat/323-add-the-size-picker-for` | `feat/322-add-the-tectonic-play-screen` | #323 | | |
| 24 | `feat/324-add-notes-to-the-tectonic` | `feat/323-add-the-size-picker-for` | #324 | | |
| 25 | `feat/325-add-assists-and-their-settings` | `feat/324-add-notes-to-the-tectonic` | #325 | | |
| 26 | `feat/326-complete-the-keypad-digits-and` | `feat/325-add-assists-and-their-settings` | #326 | | |
| 27 | `feat/327-add-hints-to-the-tectonic` | `feat/326-complete-the-keypad-digits-and` | #327 | | |
| 28 | `feat/328-add-the-tectonic-learn-list` | `feat/327-add-hints-to-the-tectonic` | #328 | | |
| 29 | `feat/329-add-the-tectonic-finish-card` | `feat/328-add-the-tectonic-learn-list` | #329 | | |
| 30 | `feat/330-show-pergame-stats-on-the` | `feat/329-add-the-tectonic-finish-card` | #330 | | |
| 31 | `chore/331-check-tectonic-texts-in-en` | `feat/330-show-pergame-stats-on-the` | #331 | | |
| 32 | `feat/332-port-the-tectonic-grid-and` | `chore/331-check-tectonic-texts-in-en` | #332 | | |
| 33 | `feat/333-port-the-tectonic-digit-step` | `feat/332-port-the-tectonic-grid-and` | #333 | | |
| 34 | `feat/334-read-tectonic-regions-from-the` | `feat/333-port-the-tectonic-digit-step` | #334 | | |
| 35 | `feat/335-port-the-scan-transition-animation` | `feat/334-read-tectonic-regions-from-the` | #335 | | |
| 36 | `feat/336-add-the-tectonic-correction-screen` | `feat/335-port-the-scan-transition-animation` | #336 | | |
| 37 | `feat/337-grade-a-tectonic-scan-and` | `feat/336-add-the-tectonic-correction-screen` | #337 | | |
| 38 | `feat/338-route-the-scan-link-by` | `feat/337-grade-a-tectonic-scan-and` | #338 | | |
| 39 | `chore/339-measure-tectonic-scan-smoothness-and` | `feat/338-route-the-scan-link-by` | #339 | | |
| 40 | `docs/340-add-the-tectonic-scan-statement` | `chore/339-measure-tectonic-scan-smoothness-and` | #340 | | |
| 41 | `feat/341-add-the-tectonic-maestro-flows` | `docs/340-add-the-tectonic-scan-statement` | #341 | | |
| - | - | - | #342 | - | human task, not in the stack |
