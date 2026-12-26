# UI alignment and correction flow

**Status:** the developer approved all six proposals on 2026-12-23. An agent wrote this document.
**Source:** the code on `origin/develop`, read only. Nothing ran on a device or a simulator.

## Scope

- Make equal things look and behave the same, inside the current Op-art design system.
- Make the scan correction flow shorter and calmer.
- A new visual direction is out of scope.

Drawings: [UI boards](https://claude.ai/artifact/6xetXN7GJuGmv5rmBjAyhM) and
[panel motion sketch](https://claude.ai/artifact/EhhRvoDDZpE3PskyH58S7g). Both are private and approximate.

## Decisions

The developer approved the Proposal column.

| # | Question | Proposal |
| --- | --- | --- |
| 1 | How does the player answer a doubtful cell? | Pad first: the digit pad opens at once, and the guess is highlighted. No Yes/No step |
| 2 | Does the panel height change between steps? | No. Two heights only: summary and checking |
| 3 | Where is the wave line on the correction panel? | On the resting panel only (summary, failure) |
| 4 | How do we ask about a wall? | "Is this line thin or thick?" with the buttons "Thin" and "Thick" |
| 5 | Which word does the player read for a region? | "area". The code and the glossary term "region" stay, with a glossary note |
| 6 | Are these general rules right, mainly 6, 7 and 8? | See below |

Decision 1, other options: a large "Yes" button above the pad, or one review of all doubtful cells.
The first makes a tall panel. The second makes it easy to approve a wrong digit.

## Bugs

| Bug | Where |
| --- | --- |
| "Retake" on the Tectonic correction screen goes Home | `tectonic/screens/CorrectionScreen`, `TectonicScanScreen` |
| The custom puzzle error is invisible in the Colour looks (same colour as its box) | `theme/opart/opart.colour.ts`, `CustomSheet` |
| The Tectonic technique page has no gap between its parts | `tectonic/screens/TechniqueScreen` |
| The Tectonic scan failure page uses `StatusBar style="auto"` | `TectonicScanScreen` |

## General rules

| # | Rule | Today |
| --- | --- | --- |
| 1 | One button component (`PanelButton`) with primary, outline and text kinds, height 52 | Several hand-made buttons, pill buttons on game over, plain iOS buttons on camera permission |
| 2 | Buttons, keys, cards and sheets have square corners. Controls over a camera image or a board stay round. The timer pill, round tools, dots and the finish card stay | Mixed radii |
| 3 | Every control dims to 0.7 opacity on press | Number keys and digit pads give no feedback |
| 4 | A selected option is a solid accent fill with white text. The board keeps its own style. The round Notes button is an open point | Several styles |
| 5 | One bottom sheet shell (below) | Five sheets built separately |
| 6 | Screen titles are 28 pt in the top bar. Only "Check the scan" is large | Mixed sizes |
| 7 | Section headings use `SectionHeading`, also on Stats. This can look busy | Stats differs |
| 8 | One digit pad, keys 50 high. This can be tight on Tectonic | 50 on Sudoku, 60 on Tectonic |
| 9 | The same action gives the same haptic | No tap on a Tectonic scan digit, no tick on the Home game switch |

## Sheets and popups

- **One shell** for the level picker, custom puzzle, scan share notice, developer menu and game over.
- The shell is square, edge to edge, with a 1.5 pt accent line at the top. It has no wave line.
- It rises while the scrim fades. A tap outside or "Cancel" closes it. No "Cancel" when an answer is required.
- "Start a new game?" moves from an iOS alert to this shell.
- "Not now" on the scan share notice becomes an outline button. The developer menu "X" becomes "Cancel".
- Other iOS alerts stay (account, sign out, sync, photo error).
- Panels inside a screen (hint, correction) have no scrim. The hint card gets a square border.

## Correction screens

The top bar, panel, summary, progress dots, paper crop and camera are already shared.

### Components to merge or restyle

| Change | Detail |
| --- | --- |
| One `CheckCard` | Replaces the header that `CorrectionCheck`, `TectonicCheck` and `TectonicFix` each build |
| One `DigitPad` | Replaces the two `CorrectionPad` components. Tectonic adds Given / Mine |
| One failure panel | Tectonic uses `FailurePanel` with "Retake" and "Fix by hand", not its own page |
| Camera permission | App buttons and fonts |

The grids stay separate, because the puzzles differ. Developer-only tools do not change.

### Motion (depends on decisions 1 to 3)

- The panel rises once when checking starts, and drops once when it ends.
- Between cells the keys do not move. Only the crop, the question and the highlight change.
- Space stays reserved for parts that are absent, for example the progress dots.
- A wall question uses the same height. A larger crop fills it, and the buttons stay at the bottom.
- Old content fades out before new content fades in. Today they overlap.
- The selection tile slides between doubtful cells too. Today it is hidden on them.
- Reduce Motion stays in force.

### Copy (depends on decisions 4 and 5)

| Today | Proposed |
| --- | --- |
| "Is this a wall?", "Is this a line?", "Wall or line?" | "Is this line thin or thick?" |
| "Suggested: change 1 wall" | "1 line looks wrong" |
| "A region has more than 9 cells. Add a wall." | "An area has more than 9 cells. Make one of its lines thick." |
| "A wall has the same region on both sides. Remove it." | "This thick line does not close off an area. Make it thin." |

The accessibility labels ("Wall right of row...") and other texts with "region" follow decision 5.

## Loading states

The app has no spinner, and it gets none. A screen that waits for content shows its shape. A button that waits for an action shows that it is busy.

| Wait | Change |
| --- | --- |
| App start, Tectonic generation, scan reading | None |
| A game opens | The empty grid shows, then the digits fade in. No shimmer |
| Stats load | The content fades in. No shimmer |
| Sign in, sign up, Google, code | Busy button |
| Photo choice, Tectonic Play check, account deletion | Busy button |
| Account check | Keep the line of text |

- `PanelButton` gets a `busy` state with a small wave line that moves. It stays still with Reduce Motion.
- A lint rule blocks `ActivityIndicator`.

## Check on a device

- A tall Sudoku panel can cover the bottom grid rows on a small iPhone. Tectonic pans the board, Sudoku does not.
- The four bugs.
- Rules 7 and 8.

## Related issues

- [#428](https://github.com/vandemaelefelix/sudoku/issues/428): Learn screens, Home and sign-in buttons, theme tokens. Overlaps the general rules.
- [#365](https://github.com/vandemaelefelix/sudoku/issues/365): shared game session and keypad in `gameKit`.
- [#426](https://github.com/vandemaelefelix/sudoku/issues/426): the rest of the `gameKit` extraction.

## Suggested split

1. The four bugs. They need no decision.
2. General rules and sheets.
3. Correction components (`CheckCard`, `DigitPad`, failure panel, camera permission).
4. Correction flow, motion and copy. This changes behaviour, so it may need an update to
   `docs/architecture/00-concepts/scan-pipeline.md`.
