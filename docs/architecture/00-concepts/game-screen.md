---
status: DRAFT
concept: game-screen
---

# Game screen

## Why

The game screen is where the player spends almost all of the time in the app. It must be calm,
fast and clear on a phone held in one hand. The screens only draw the state of the game.
Every rule lives in `@sudoku/core` (SUD-04), so Vitest tests the rules and the UI issues can
run in parallel.

The [design canvas](https://claude.ai/artifact/U23JHiGA1Pq3HJX6oMiBF4) holds the agreed
screens, in the Daylight and the Midnight theme. The app has since moved to the three Op-art
colourways (ADR-025). The canvas is still the reference for layout and states. Its colours are not. This concept says what the screen does. The canvas shows how it looks.

## What

The screen has four parts, from top to bottom:

| Part | Contents |
| --- | --- |
| Header | A back button to the home screen. The timer, which is also the pause button. Three dots. One dot fills for each mistake |
| Grid | 81 cells in nine boxes. A **given** is locked and drawn with `type.given`. An **entry** uses `type.entry`. **Notes** show as a 3 × 3 set of small digits with `type.note`. A wrong entry has the conflict colour |
| Tools | Undo, Erase, Notes and Hint. Undo and Erase are disabled when they cannot act. Notes is a toggle: in **notes mode** a number key toggles a note. While a hint is open, the **hint card** covers the tools (see [hints](hints.md)) |
| Keypad | One key for each number 1 to 9. The key of a **complete number** is disabled and faded. While a hint is open, the **hint card** covers it |

The tools and the keypad form the **dock**. The dock height never changes, so the grid keeps its
size and its place.

### Assists

An **assist** shades cells to help the player see the board. The player turns each assist on
or off in Settings. All four are on by default.

| Assist | When on | When off |
| --- | --- | --- |
| Row and column | Shades the row and the column of the selected cell | No shade |
| Box | Shades the 3 × 3 box of the selected cell | No shade |
| Selected cell | The selection tile marks the **selected cell** | No tile. The other shades still show where it is |
| Same numbers | Shades every cell that holds the number of the selected cell | No shade |

The grid marks the selected cell with a **selection tile**: a fill clearly stronger than the shades, with no border. The
tile lies above the cell fills and under the digits and the grid lines, so a line never doubles. It slides to a new cell.
With Reduce Motion it jumps (ADR-026).

A board with more than 100 cells has no entrance, no tile slide and no pulse in its cells.
The animations are too slow there. The tile then jumps to the selected cell.

A wrong entry keeps its conflict fill, whatever the assists are.

### States

```mermaid
stateDiagram-v2
    [*] --> Playing
    Playing --> [*]: back
    Paused --> [*]: back
    Playing --> Paused: timer tapped, or app leaves the foreground
    Paused --> Playing: grid or timer tapped
    Playing --> GameOver: third mistake
    Playing --> Solving: last correct number
    Solving --> Finished: after the solve pulse
    GameOver --> Playing: try this puzzle again
    GameOver --> [*]: new puzzle or home
    Finished --> [*]: new puzzle or home
```

Back returns to the home screen. The game stays saved, so the player can resume it.
ADR-016 decides how the app moves between the home, game, scan and settings screens.

| State | What the screen shows |
| --- | --- |
| Playing | The grid, the tools and the keypad. The timer counts |
| Paused | The grid hides every digit and note. A "Paused, tap to resume" layer covers it. The tools and the keypad are faded and do not act. The timer stops |
| Game over | The **game over sheet** rises from the bottom over a light scrim. It says "Out of mistakes". It shows how many cells were right and the time played. Its buttons: Try this puzzle again, New puzzle, Back to home |
| Solving | A short pause for the solve **pulse**. The controls do not act |
| Finished | The **finish card** over a scrim, with New puzzle and Back to home below it |

These are screen moments, not core statuses. The core has the game statuses playing, paused, lost and won. Game over shows a lost game. Solving and Finished show a won game.

### Pulses

A correct number can complete a row, a column, a box, all nine of a number, or the whole
grid. Each completion sends a **pulse**: a wave of the accent colour that starts at the cell
and spreads out, cell by cell. A digit in the wave grows for a moment. A key that becomes
complete plays a short animation, then fades. A haptic goes with each pulse. With Reduce
Motion on, the screen shows no pulse animation.

The correction screen plays the same pulse across the whole grid from the centre cell when a scanned grid verifies as solved.

### Feedback

Each move gives one **haptic** and, for some moves, one **cell mark**. One move never gives
two haptics, so two taps never blur together.

| Move | Haptic | Cell mark |
| --- | --- | --- |
| A correct number | tap | none |
| A note, a clear, an erase or an undo | tick | a flash on the cell that an undo restored |
| A hint, from "Fill it" | soft | a glow on the hinted cell |
| A wrong number | warning, or error for the third mistake | the digit shakes, and a mistake dot fills |
| A completed row, column, box or number | thud | the pulse |
| The solved grid | success | the solve pulse |

- The Notes tool, pause and resume also give a haptic: tick for Notes, soft for pause and resume.
- The finish card gives a thud when it lands with a "New best" badge.
- After the third mistake, the **lost hold** keeps the board in view for 400 ms. Then the game over
  sheet rises.
- Try this puzzle again and New puzzle let the sheet or the card sink before the new game shows.
- Try this puzzle again is a new game in progress with the same puzzle, a new id and the same seed. The lost game stays in the history.
- Every screen starts a game through the puzzle start. It asks before it replaces a game in progress. The game over sheet and the finish card do not ask, because their game is over.
- With Reduce Motion on, the fades stay. The slides, the scales and the shake go.
- The **haptics switch** in Settings turns every haptic off. Reduce Motion does not stop haptics.

### Hint card

A tap on Hint opens the **hint card** in the dock. The tools and the keypad sink and fade, and the
card rises into their place. They stay in the layout under the card, so the grid does not move. The
card covers the dock from edge to edge, so it has the width of the grid. It is not modal: it has no
scrim, and the grid stays live. The grid marks the cells of the hint with soft fills, and the
selection tile steps back. The [hints](hints.md)
concept describes the rungs, the buttons, the roles and the motion.

Close (X) and "Fill it" end the hint. The card sinks, and the tools and the keypad come back.

```mermaid
stateDiagram-v2
    [*] --> Card: Hint
    Card --> Card: More help, Show answer, Next step
    Card --> [*]: Fill it, Erase it, close
    Card --> [*]: a pause, the end of the game
```

| State | What the screen shows |
| --- | --- |
| Card | The hint card in place of the tools and the keypad. The grid shows the highlight of the rung |

"Learn more" on the card opens the technique page over the game. Back from the page returns to the
game with the hint still open.

A selection keeps the hint open. Back closes the screen, so the hint ends with it.
The open hint is not saved.

### Finish card

The **finish card** shows the result of a solved puzzle:

- the level, for example "Solved · Medium",
- a "New best" badge when the time beats the best time of that level,
- the time,
- a small copy of the solved grid, with givens and entries in two styles,
- the mistakes (for example 1/3), the hints and the best time,
- the source: "Scanned from paper" with a scan icon, or the puzzle number,
- the date.

The card shows after the solve pulse. With Reduce Motion on, it shows at once.

- "New best" shows when the game counts toward the best time and its time is shorter than the
  stored best time of the level. Only a won generated game without hints counts (ADR-012). The
  first counted win at a level is a new best.
- The puzzle number is the seed of a generated puzzle (ADR-011).
- The card tilts a little with the movement of the phone, and a shine moves over it (ADR-017).
  With Reduce Motion on, it does not tilt.

### Camera for large boards

Large boards can make each cell too small to tap or read. The **camera** adds zoom and pan only when the **fit cell** is under 32 pt. Smaller boards render unchanged, with no gesture handlers and no Fit icon.

The Tectonic game board and the Tectonic correction grid use `ZoomableBoard` from `mobile/src/gameKit/`. Sudoku does not use it.

| Rule | Value |
| --- | --- |
| Enable threshold | Fit cell under 32 pt (measured after layout and rotation) |
| Fit scale | `1` (the whole board fits inside the viewport) |
| Comfort scale | Cell size of 44 pt, clamped to the maximum scale. A tap on an area never zooms out below it |
| Tap threshold | A cell on the screen under 32 pt is too small to tap. The board takes no touch itself, and a tap focuses the area and selects the cell |
| Maximum scale | Cell size of 56 pt, hard cap `4` |
| Pinch snap | A pinch that ends below scale `1.1` snaps back to fit |
| Minimap | Shown above scale `1.15`, about 64 pt |
| Control fade | The Fit icon and the minimap fade out after 1.5 s without a pan, a pinch or camera movement. A tap does not bring them back |
| Pan slack | A board that overflows pans up to 20 pt past its frame. A drag follows up to 24 pt more and springs back. A fling stops softly |
| Hint zoom | A hint centres the cells that it names and zooms until a cell reaches 32 pt |
| Camera move from code | 350 ms, slow at the start and at the end |

The camera stores `{ scale, tx, ty }` and applies a Reanimated transform around the board centre. Cell `Pressable` views stay inside the transform, so native hit testing and the selection tile stay aligned.

- **Tap:** while a cell on the screen is under 32 pt, a finger cannot hit one cell with confidence. The tap zooms to the area (the region of the Tectonic cell under the finger) and selects the cell. The camera then shows the player which cell that is. The board takes no touch in this state. Once a cell is 32 pt or more, a tap selects the cell as usual.
- **Pinch and pan:** a pinch zooms around the fingers and follows them, so a two-finger drag pans. One finger pans only when zoomed, or when another view covers a part of the board. A pan keeps some speed after the finger lifts.
- **Gestures and moves:** a finger on the board stops a camera move. A touch that stops the momentum of a pan is no tap. The board holds still while only one finger of a pinch stays down.
- **Clamping:** the board covers the viewport on an axis where it is larger, except for the pan slack. It centres on an axis where it is smaller.
- **Blur behind the bars:** on the game screen, the board runs on behind the header, the caption and the dock. A blur and a light wash of the page colour cover it. The blur shows only past a side with hidden board. The covers lie outside the viewport, so every point inside it takes touches as before. A board behind a cover takes no touch.
- **Edge fade:** the correction screen has no blur. Each side of its viewport with hidden board fades softly to the page colour. The fade takes no touch.
- **Screen edges:** a zoomable board reaches the left and right edges of the screen. It has no fade or blur on those sides.
- **Covered bottom:** the panel of the correction screen grows over the board. The camera then uses the part above the panel.
- **Auto-pan:** a selection change from a hint or check pans the minimum to bring the cell inside the viewport inset by one cell. Scale does not change. A direct tap on a visible cell does not pan. A tapped cell under the panel does.
- **Highlight focus:** a hint or suggested fix with cells outside the view moves the camera to show them.
- **Hint zoom:** a hint brings the cells that it names to the centre. It zooms in a little while its cells are small. It zooms out only when the cells do not fit.
- **Tap mark:** the game board marks a tapped cell at once, before the selection renders. The old selection hides at once. The mark lies under the grid lines and has the colour of the selection.
- **Fit icon:** a small icon button in the top-right corner of the board. It shows only while zoomed and resets the camera to scale `1`. It is see-through. A faded control takes no touch. With a screen reader on, the Fit icon stays.
- **Accessibility:** Reduce Motion makes camera moves instant and gives a pan no momentum. A one-time "Tap an area to zoom in" hint persists in settings storage once dismissed or used.
- **Minimap:** shows the board outline and the viewport rectangle in the bottom-right corner. It takes no touch. A tap on or near it hides it until the next pan or pinch, so the board behind it is clear. It is see-through and fades with the Fit icon.

### Game session

One **game session** holds the game in progress. It is plain TypeScript, so a test runs it without a React render. It owns four things:

- the **session reducer**, which maps each action of the player to the core rules,
- the **clock**, which counts the time played once a second while the game is playing,
- the **pause when the app leaves the foreground**,
- the **save snapshot**: when to save, and which game to save.

The session saves the game after each move that changes data a resume needs. A selection and a clock tick do not save. `needsSave` in `@sudoku/core` decides, next to `toSavedGame`, so a new `Game` field cannot be forgotten.

When the app leaves the foreground, the session does these steps in this order:

1. It counts the time since the last clock report.
2. It pauses the game.
3. It saves the paused game with the exact time played. The save is one write.

The hook `useGameSession` adds the one `AppState` listener of the game. It runs the clock while the screen shows. It saves the game when the screen closes (QR-11).

The three contexts of `GameProvider` split the session by how often it changes:

- The actions never change.
- The state changes on a move.
- The time changes once a second.

### Settings

The Settings screen has four groups:

- **Assists:** a switch for each of the four assists, with a small live preview of the grid.
- **Theme:** a choice of the three colourways: Cobalt, Forest or Bordeaux (ADR-025).
- **Appearance:** Auto, Light or Colour. Colour makes the accent the page and the selected cell white (ADR-026).
- **Feedback:** the haptics switch.

### Rules that the screen shows, not owns

`@sudoku/core` decides these rules. The screen only draws the result:

- A given cannot change.
- A placed number removes itself from the notes in its row, column and box.
- A wrong number counts as a **mistake**. Undo does not remove a mistake. The third mistake
  ends the game.
- A **hint** teaches the next step in rungs. It counts one hint when it shows the answer. See [hints](hints.md).
- A number is complete only when all nine are placed correctly. Wrong placements do not count.
- The timer does not count during a pause or after the game ends.

## Open questions

| Question | Decided by |
| --- | --- |
| The motion sensor that tilts the finish card | Decided: ADR-017 |
| Which cell a hint picks. The hint plan picks it. The hint card leads the player to it | Decided: ADR-032 |
| An option to turn off the entry check | Not planned |
| VoiceOver labels for each cell and Dynamic Type sizes | Not planned |

## Constraints

| ID | Constraint |
| --- | --- |
| SUD-01 | The game and the scanner MUST work fully without a network connection. |
| SUD-04 | `@sudoku/core` MUST NOT depend on React Native, Expo or any I/O. |
| Touch target | Every button and key MUST have a touch target of 44 pt or more. The grid cells are the one exception: nine cells share about 358 pt on a 390 pt screen, so each cell is about 38 pt. |
