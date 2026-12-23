---
status: ACCEPTED
---

# ADR-014: Scan overlay effects as plug-in modules, with an effect lab in development builds

| Field   | Value      |
| ------- | ---------- |
| Project | Sudoku     |
| Status  | Accepted   |
| Date    | 2026-10-11 |
| Contact | Felix      |

## Context

The live overlay on the camera screen shows the user that the app sees the grid
([scan pipeline](../00-concepts/scan-pipeline.md)). The prototype "Scan flow studies" has 21 live
overlay effects in four families: path, shader, screen and simulation. A browser shows them, but
the developer must judge them on the real camera, with real corners, real light and the frame
budget of the phone.

Before this decision, the dot field was the only overlay. It computed its own grid facts: found,
lost, jump, presence and motion. A second effect would repeat that code. The
[effect lab design](../../superpowers/specs/2026-10-11-effect-lab-design.md) gives the full
reasoning.

## Alternatives Evaluated

| Option | For | Against |
| --- | --- | --- |
| One React component per effect | Simple to start | Each component repeats the grid facts and the frame callback. A switch mounts a new canvas and loses the grid state |
| One shader with an effect index | One draw call | Fits only the shader family. Path and simulation effects cannot live in one shader. One compile error stops every effect |
| **Effect modules on one engine and one scene** | The grid facts are computed once. An effect is one folder and one line. A switch keeps the scene | A small framework to keep: the effect interface, the draw kit and the registry |

## Decision

1. An effect is a module with three worklets: `create`, `step` and `draw`
   (`src/scan/effects/types.ts`). An effect reads the scene. It never changes the scene.
2. `stepScene` computes the grid facts once per frame on the UI thread: the grid and its
   matrices, the found and lost events, presence, motion and the steady state.
3. One engine, `EffectCanvas`, runs one frame callback and records one Skia picture. The active
   effect is a shared value with an index into `EFFECTS`. Only the JS thread writes it.
4. The engine makes the paints, the star sprite and the compiled runtime shaders once, in a draw
   kit. An effect does not make them per frame.
5. A shader effect is a Skia runtime shader in SkSL. Runtime SkSL has no `fwidth`, so the shader
   calculates the pixel size from the Jacobian of the inverse homography.
6. A development build has an effect lab: a dev pill on the camera screen lists the effects and
   switches at once. The pill saves the effect id as `lab.effect` through `SettingsRepository`
   on the expo-sqlite key-value store (ADR-012).
7. A release build has no pill, reads no setting and runs `DEFAULT_EFFECT` (Gathering dots) only.

## Amendment: the lock-on tracker beside the scene (2026-10-21)

The lock-on rule of ADR-019 does not live in the scene. The scene held the drift, the dwell and the warm-up, so every effect could read them.

- The lock-on tracker (`src/scan/utils/lockOn.utils.ts`) owns the drift window, the dwell, the warm-up, the minimum grid size and the one-shot lock.
- The engine runs it after `stepScene`. It gives the tracker the grid, the found event and the time.
- The engine copies two values to the scene: `lockProgress` and `lockedAt`. An effect reads only these two.
- From lock-on, the scene keeps the locked quad. The tracker fires once, in the frame of lock-on.
- The lock latch (same file) lets the first of the shutter and the automatic lock-on start the scan.

Decision 1 and decision 2 stay. An effect still reads the scene and never changes it.

## Consequences

- To add an effect, add a folder in `src/scan/effects/` and one line in `effects/registry.ts`. To
  remove an effect, delete both.
- The scene and one effect must stay within 4 ms per frame on the UI thread.
- A shader that does not compile draws nothing, and the development log names it. Jest compiles
  every SkSL source with CanvasKit, so most compile errors fail `just test-ts`.
- The saved choice is a key-value pair, not a row. The row rules of ADR-012 (UUID keys,
  timestamps, soft delete) are for data that may sync. A development setting does not sync.
- Lock-on does not exist yet. Each effect shows its lock-on reaction in the steady state.
- The other 17 effects of the prototype can come later without a change to the engine.

## Reassessment Triggers

- The developer picks an effect for players. A player setting needs its own ADR and a settings
  screen.
- One effect needs more than 4 ms per frame, or needs a fact that the scene does not give.
- The lock-on rule exists. Then the scene gives a real lock-on event in place of the steady state.

## Amendment 2026-10-22: accepted

The code on `develop` proves this decision. The status moves from Proposed to Accepted. The decision does not change.

- `mobile/src/scan/effects/` holds the effect modules, the registry and `EffectCanvas` (#23, #24).
- The effect lab and its dev pill run only in development builds (#24).
- `mobile/src/scan/utils/lockOn.utils.ts` holds the lock-on tracker of the amendment (#183).

## Amendment 2026-12-23: one overlay, no effect lab

The developer keeps Gathering dots. No other effect goes to players, so the plug-in layer has one user.

- The effects grid lattice, ripples and spotlight brackets are removed.
- The effect registry, the effect interface and the runtime shaders are removed. The engine calls the dot field directly.
- The effect lab, its dev pill and the saved setting `lab.effect` are removed. An old saved value stays in the store, and no code reads it.
- Decisions 1 and 5 to 7 no longer apply.
- Decision 2 stays, without presence: `stepScene` computes the grid facts once per frame.
- Decision 3 stays, without the effect index: one engine runs one frame callback and records one Skia picture.
- Decision 4 stays, without the runtime shaders: the engine makes the paints and the star sprite once.
- The lock-on amendment stays. The dot field reads `lockProgress` and `lockedAt` from the scene.
- The consequences about new effects and shaders, and the reassessment triggers about effects, no longer apply.
- The scene and the dot field stay within 4 ms per frame on the UI thread.

A second overlay effect needs a new ADR. Git keeps the removed code.
