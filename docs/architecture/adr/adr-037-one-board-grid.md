---
status: DRAFT
---

# ADR-037: One board grid for Sudoku and Tectonic

Amends [ADR-015](adr-015-theming.md) and [ADR-031](adr-031-display-grid-fill-colours.md): the game grid has one theme
subscriber, the lines layer.

| Field   | Value      |
| ------- | ---------- |
| Project | Sudoku     |
| Status  | Proposed   |
| Date    | 2026-12-20 |
| Contact | Felix      |

## Context

Sudoku and Tectonic each have their own grid. The two grids drifted apart. The two `Cell` components differ in about
330 lines. There are two card grids and two correction grids. A change to the look needs two edits. A later Sudoku grid
that is bigger than 9 × 9 needs a third.

The game grid reads no theme hook (ADR-015, ADR-031). Only the display grids do. Tectonic draws its lines in one Skia
canvas. Sudoku draws them with views.

Issue #446 (epic #445) asks for one presentational grid. The game engine tells it what to look like. The transitions
and the animations must look the same after the change.

## Alternatives Evaluated

| Option | For | Against |
| --- | --- | --- |
| Keep two grids. Share only the building blocks | No risk for the layout. Small diff | The cells and the layouts keep drifting. Every look change needs two edits |
| One big `Grid` with a flag for each game | One file | Each flag leaks a game into the shared code. The file grows with every game |
| Pixel-identical layout with the gap layout of Sudoku | No shift at all | The shared code keeps the gap and `boxExtra` maths, only to protect a difference of under 1 pt. It blocks a clean bigger grid |
| An `extras` slot instead of the hint extras in the cell | The cell stays smaller | Shared and game code mix in one component. A change to the look of a layer still needs two edits |
| Keep the scan correction grids out for good | No work on the scan screens | A third grid stays. The scan screens drift again |
| The whole grid subscribes to the theme | One rule for all colours | Every cell renders again on a theme switch. This breaks ADR-015 |
| **One `BoardGrid` in `gameKit`. Each game keeps a thin connector** | One look. One layer order. The engine stays out of the cell | One more subscriber for each grid |

## Decision

1. **Layout.** The new layout is equivalent to the old one within 1 pt. The animations stay identical. The animation
   functions and their tests do not change. A call site may move. The maths may not change.
2. **Layers.** Each cell has one layer stack. The order is: base (region tint or plain fill), conflict fill, shade (`peer` or `same`),
   selection tile, hint role (`focus`, `pattern` or `target`), conflict hatch, pulse wave, mark flash, then the digit or
   the notes. The conflict fill lies under the tile, so the tile still marks a selected wrong cell. Sudoku did this
   before. In Tectonic, the conflict fill lay above the tile, so a selected wrong cell now shows its tile. The engine only says which layers are on. The colours come from theme tokens.
3. **Opacity.** Opacity is a look setting of the grid. It is not a cell field. `shadeOpacity` is 0.6 for Tectonic and
   1 for Sudoku. An opaque shade over the plain fill gives the same pixels as the current background swap of Sudoku.
4. **Hint extras.** The cell owns the Sudoku hint extras as optional fields that name a look: struck notes, a ghost
   digit in an empty cell and an accent digit. They are off by default. The cell never knows what a hint is.
   The cell also owns the extras of the scan correction screens, as optional fields that are off by default: the check ring
   (a dashed ring above the digit, solid when the cell is open), a warning fill, a muted solution digit, a corner note and a
   badge for the dev overlay. Only the correction screens turn them on. A change to the grid then changes the ring too.
5. **Geometry.** A row holds equal square cells. The grid has an optional fixed width. Without it, the grid measures
   itself with `onLayout`. The cell size is `(width - frame) / columns`. The rounding stays as the Sudoku play grid
   rounds today. The grid does not use absolute `left` and `top`. The lines sit on the cell edges. The selection tile
   uses the cell size, the row and the column. `boxExtra` goes away.
6. **Board model.** The model has `rows`, `cols` and `regionOf` (the region of each cell). Sudoku builds it from a box
   size. Tectonic builds it from its layout. The shared code has no hard-coded 9. The notes layout stays 3 × 3 for the
   digits 1 to 9.
7. **Place and tests.** The code lives in `mobile/src/gameKit/`: `BoardGrid`, `BoardCell`, `BoardLines`, the board model
   and the cell view type. They import no game folder. Each game keeps a connector (about 40 lines). The two game
   `Cell` components and the Tectonic `CellRows` go away. `BoardCell` takes a `testIDPrefix`. Sudoku keeps `cell-12`.
   Tectonic keeps `tectonic-cell-12`.
8. **Theme.** The cells use stylesheet colours and read no theme hook. Only `BoardLines` subscribes with
   `useUnistyles`, because its views and its canvas need plain values. The line widths come from `UnistylesRuntime.getTheme()` without a
   subscription. Display grids keep `displayFill` and `useUnistyles()` for their fill layers (ADR-031). A render-count
   test proves that a theme switch renders the lines layer and no cell.
9. **Order.** The scan correction grids move last (issue #451). Both correction grids use `BoardGrid`. Both run bare: the
   screen keeps its own fill and lines under the transition canvas, so the hand-off does not move. The Sudoku grid is as wide as
   the grid square plus its frame, so a cell is exactly a ninth of the square. The cells may sit up to 0.78 pt off the lines of the
   transition, as the Tectonic cells do. `CorrectionTile` stays outside the cells: the screen slides it under the cells and
   under the warning fill of a cell to check. The grid takes one reveal input (`CellReveal`): a time `SharedValue`, the results time
   and plain timing members. The Tectonic `Reveal` and the Sudoku `useSweepReveal` both give it. Reanimated tracks only a `SharedValue` in the worklet closure or in a plain object. It does not track a function in an object.
10. **Line drawing.** `BoardLines` draws the lines as views, merged into runs on whole pixels. Android stretches the bitmap
    of a Skia canvas under a zoom, so zoomed lines in a canvas are blurry. Only a reveal draws in a Skia canvas, because it
    clips the lines. The canvas mounts with the grid, because a new Skia canvas on Android stays blank for a frame.
    At the end of the reveal, the views replace the canvas.
    Views of an opaque colour overlap, because two views that abut show a seam under a zoom. On cells below 30 pt, the
    walls and the thin lines get narrower, down to 0.6 of the theme width. The frame keeps its width. A display
    board keeps the theme widths. The scan transition uses the widths of the board that takes over.

**Amendment.** ADR-015 and ADR-031 stay true for the cells. The consequence "A theme switch does not re-render the
grid" holds for the cells only. The lines layer is the one allowed theme subscriber in the game grid.

## Consequences

- The layout of the Sudoku grid shifts by less than 1 pt.
- A large board has some hundreds of line views.
- The first frame of a reveal canvas on Android can be blank (decision 10).
- The test ID prefix keeps the existing tests and IDs.
- The shared code has no 9 in the board model. There is no 16 × 16 keypad, solver or generator yet.
- A look change needs one edit. A new game needs a connector and no cell.

## Reassessment Triggers

- The blank first frame shows on a device. Then change how the canvas mounts.
- A large board is slow to mount or to zoom. Then reconsider decision 10.
- A bigger Sudoku needs a notes layout that is not 3 × 3. Then reconsider decision 6.
- Unistyles fixes the stale fills (ADR-031). Then the display grids can drop `useUnistyles()`. Reconsider decision 8.
