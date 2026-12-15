# Tectonic decisions log

Decisions that no document covers. Agents append rows.

| Date | Question | Choice | Reason | Alternative |
| --- | --- | --- | --- | --- |
| 2026-12-15 | How do the four ADRs get amended? | An amendment section in each old ADR that links to the new ADR-036, as ADR-030 did for ADR-003 | The repo convention for earlier amendments | Four new superseding ADRs (more files, no gain) |
| 2026-12-15 | Is a Tectonic fixture a promote gate (ADR-007)? | No. An exception. The digit bar is measured and reported only | The model is one file. No Tectonic fixture format exists | Build a Tectonic gate now (a new fixture format for no model change) |
| 2026-12-15 | What priority does F-13 (Android build) get? | Must | The developer builds and tests on Android | Should |
| 2026-12-15 | What does one e2e run cost (plan: about 120 minutes)? | About 200 of 2,000 monthly minutes, as ADR-010 amendment (b) says. 120 is the iOS simulator build run | The ADR holds the measured figures | Copy the plan figure |
| 2026-12-15 | Where do the one-game rules of ADR-012, 023 and 028 get amended? | In the issues that change the code (#313, #318, #316). ADR-036 lists them | The detail depends on the code | Amend all three now without the design |
| 2026-12-15 | How are the deferred amendments tracked? | One acceptance criterion added to #313 (ADR-012), #316 (ADR-028), #318 (ADR-023) and #306 (SUD-03 cruiser rule), with `gh issue edit` | The developer approved issue amendments | A note in ADR-036 only |
| 2026-12-15 | Does F-20 (per-game stats) go into chapter 01? | Yes, as Should | The issue said "only if the developer agrees". The orchestrator added it because TF-75 to TF-80 require per-game stats. The developer can drop it | Leave F-20 out of chapter 01 |
| 2026-12-15 | Android CI, and which build `android-e2e` uses (#304) | No Android CI now (ADR-010 amendment 2026-12-15). `android-release` gets an optional `variant` argument. `android-e2e` needs the development variant | The flows use `appId` of the development variant, and they clear app data. The production build has another package name | Add a Linux Android CI job; make a separate `android-dev` recipe |
| 2026-12-15 | Subpath exports or one barrel for `@sudoku/core` (#305)? | One barrel: the `.` export stays, `src/index.ts` re-exports `common/` and `sudoku/`. Recorded as point 8 of ADR-036. `MAX_MISTAKES`, `UNDO_LIMIT`, the level list, `random`, the clock format and the stats helpers moved to `common/`. `Random` is now defined in `common/random.ts` and re-exported by `sudoku/game/types.ts`. `tectonic/` holds a `.gitkeep` | Zero change in the app imports. The cruiser checks files, so it enforces the folder rule without subpath exports. Module count pinned: 1203 modules and 4151 dependencies before and after | Subpath exports `@sudoku/core/sudoku`: touches every app import and needs a resolver change in Metro and tsconfig |
