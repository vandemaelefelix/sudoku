# Tectonic blockers

Blockers, skipped checks and items for the developer. Agents append rows.

| Date | Item | Impact | Needs |
| --- | --- | --- | --- |
| 2026-12-15 | No Android device listed by `adb devices -l` on 2026-12-15 | Device slices (#312, #339, evidence screenshots) wait | The OnePlus 6T |
| 2026-12-15 | `just android-e2e` and the Android steps in `measure-quality.md` were not run: no Android device (#304). Only the "no device" failure path ran. The `adb` commands for QR-08, QR-10 and QR-12 and the `MainActivity` name are not verified. The default `android-e2e` run excludes the `model` flows (`scan.yaml` uses the iOS picker). Whether `levels.yaml` passes on Android is not verified | The acceptance criterion "levels.yaml runs on Android" stays open | The OnePlus 6T, then one run of `just android-release <device> development` and `just android-e2e mobile/e2e/levels.yaml` |
| 2026-12-15 | Core timing tests (`fuzz.test.ts` rank 1/2, `nextStepsTime.test.ts`) and `routes.test.tsx:428` fail under full `just test-ts` load on this Windows machine and pass alone. Not hidden. | The full run is red on this machine | The developer decides on limits or a CI-only run |
| 2026-12-15 | The old file `docs/superpowers/plans/2026-10-16-restructure-monorepo.md` was committed by mistake in #315 and untracked in a follow-up commit. It stays in the branch history (no secrets in it). | The file is in the history of the branch | Squash-merge #315, or the developer accepts it |
| 2026-12-15 | `just test-api` was not run for #316: Docker Desktop did not start (the engine pipe `docker_engine_linux` stayed missing). The two new db tests in `backend/api/test/db/sync.test.ts` (Tectonic round trip, old entry without the fields) are written and typecheck, but not run. The unit tests (123) pass. | The DynamoDB round trip is not verified | The developer starts Docker, then runs `just test-api` and `just dynamodb-down` |
| 2026-12-15 | API not deployed to dev (#316). No AWS login, and a push to `develop` is not allowed for an agent. | An app build with Tectonic history must not ship before the API is live on `dev` | The developer runs `just aws-login` then `just deploy-api dev`, or merges to develop, BEFORE any app build with Tectonic history ships |
| 2026-12-15 | The level test (#317) reads source text with regular expressions. It does not import the code. Two of the eight places hold no level list (see the decisions log) | A change in the format of a level line makes the test say "level list was not found" until the pattern is updated | Keep it. The message names the file |
