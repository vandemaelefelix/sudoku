---
status: DRAFT
---

# ADR-032: Hints that teach: four rungs for each step

| Field   | Value      |
| ------- | ---------- |
| Project | Sudoku     |
| Status  | Proposed   |
| Date    | 2026-10-21 |
| Contact | Felix      |

Supersedes point 3 of [ADR-011](adr-011-puzzle-generation-and-hints.md) and the hint bullet of
its v1 amendment. Amends [ADR-012](adr-012-local-persistence.md) and
[ADR-023](adr-023-player-stats.md): the meaning of `hintsUsed`.

## Context

In v1 a hint fills one random cell. The player learns nothing from it. The project has a learning
goal (F-07, quality goal 5). ADR-011 point 3 states the goal: name the area, then the technique,
then the cell. It does not say how the screen does this.

The epic #192 researched the design on 2026-10-21. The design must keep the rules of the project:
the hint code lives in `@sudoku/core` (SUD-04), the game works offline (SUD-01) and nothing leaves
the device (SUD-02). The full behaviour is in the concept [hints](../00-concepts/hints.md).

## Alternatives Evaluated

| Option | For | Against |
| --- | --- | --- |
| Two steps: show the cells and a one-line reason, then fill on a second tap | Teaches. Stays short | Each technique needs its own highlight and text |
| Three steps, as in ADR-011: name the area, then the technique, then the cell | The gentlest | Slow for experienced players |
| A setting that picks between the two | Fits both kinds of player | One more setting |
| **Four rungs (look, technique, why, answer) plus "Show answer"** | The player stops at any rung. "Show answer" reaches the answer in one tap, so no setting is needed | The text of every technique needs four rungs |

## Decision

1. **Four rungs for each step:** look, technique, why and answer.
   - Look: "Look at row 2."
   - Technique: the name and a one-line definition.
   - Why: one or two sentences.
   - Answer: "Put 9 in row 2, column 1."

   "Show answer" jumps to the answer of the last step in one tap.
2. **Candidates come from the givens and the entries.** They never come from the notes. A struck
   candidate shows only on a note that the player wrote.
3. **A wrong entry comes first.** The card says "Erase it first". This hint does not count.
4. **Every hint ends at a placed digit.** An elimination step leads, through at most 6 steps,
   to the single that it unlocks.
5. **The step choice follows how easy a person finds the technique** (Sudoku Explainer order).
   At the same rank, the step nearest the selected cell wins. The choice is deterministic.
6. **The hint card replaces the keypad,** with the same height. The grid does not move. The
   card is not modal. "I'll do it" brings back the keypad. The hint strip then shows between the
   grid and the tools. The amendment of 2026-10-22 below replaces this decision.
7. **A hint counts once.** It counts when it shows the answer, when the player taps "Fill it",
   or when the fallback shows. An answer counts once in a game session. Rungs 1 to 3 are free.
   `hintsUsed` keeps its type. The sync contract does not change.
8. **Hints stay unlimited and free.** The app tracks and sends nothing about them (SUD-02).
9. **Fallback.** When no technique fits, the card says so. It reveals the empty cell with the
   fewest candidates. This is still one cell of the solution, as in ADR-011.
10. **Cell names are plain words:** "row 4, column 9". A box has the name of its place: "the
    top-left box".
11. **Five highlight roles.** Each role is a shape plus a colour: focus unit, pattern cell,
    support digit, struck candidate and target cell. The amendment "calm highlights with fills only" of
    2026-10-22 below replaces this decision.
12. **Techniques.** The tier 1 techniques come first. The tier 2 techniques follow.

    | Tier | Technique | Highlights |
    | --- | --- | --- |
    | 1 | Full house | Focus unit, target cell |
    | 1 | Hidden single | Focus unit, support digit, target cell |
    | 1 | Naked single | Target cell, support digit |
    | 1 | Pointing | Focus unit, pattern cells, struck candidates |
    | 1 | Box-line reduction | Focus unit, pattern cells, struck candidates |
    | 1 | Naked pair and triple | Focus unit, pattern cells, struck candidates |
    | 1 | Hidden pair and triple | Focus unit, pattern cells, struck candidates |
    | 2 | Naked and hidden quad | Focus unit, pattern cells, struck candidates |
    | 2 | X-wing, swordfish | Focus units, pattern cells, struck candidates |
    | 2 | Skyscraper, 2-string kite | Focus units, pattern cells, struck candidates |
    | 2 | XY-wing, XYZ-wing, W-wing | Pattern cells, support digit, struck candidates |

    Tier 3 is not in scope: simple colouring, unique rectangle, BUG+1, jellyfish and chains.
    The jellyfish moved to tier 2 (see the amendment of 2026-10-21 below).
13. **The step contract.** The technique solver returns a `Step` with these fields:
    `technique`, `placements`, `eliminations`, `units`, `pattern`, `support` and `digits`.
    `digits` holds the digits of a pair or a triple. The hint plan and the highlight code read
    only these fields.
14. **An open hint ends in these cases:** the player fills the answer or places the target
    digit, closes the card, taps Undo, pauses, changes the board so that the plan is stale, or
    the game ends. Undo never changes the hints used. A counted answer stays counted. A pause
    ends the hint. The game does not save a hint in progress.
15. **Clean-room code.** The developer reads HoDoKu (GPL) and SudokuWiki for the logic only.
    The code copies nothing from them.

`@sudoku/core` holds the solver and the hint plan (SUD-04). The screen only draws them.

## Consequences

- For a new game, `hintsUsed` means "answers shown". A history row saved before this change keeps
  the old meaning: one cell filled.
- The best time and the flawless win become easier to reach, because rungs 1 to 3 are free.
- The solver must be deterministic, so Vitest can pin the hint of a given board.
- Until the hint card ships, the Hint tool fills the answer of the hint plan at once (amendment 2026-10-22).
- Every technique needs a text for four rungs and a set of highlights. Tier 2 adds code, not design.

## Reassessment Triggers

- Players tap "Show answer" in most hints. Rethink the rungs.
- Players use rungs 1 to 3 to find the answer, and then claim a best time. Count rung 3.
- A hint that needs more than 6 steps is common. Raise the limit or add tier 3 techniques.
- The grading by technique changes the order of the techniques.

## Amendment 2026-10-21: the jellyfish is tier 2

Point 12 lists the jellyfish as tier 3. The solver now has it in tier 2. One fish finder covers the sizes 2
to 4, so the jellyfish costs no extra code. It never fired in 4 000 generated puzzles, so hints rarely meet it.
Tier 3 keeps simple colouring, unique rectangle, BUG+1 and chains (see the amendment below for the solver).

## Amendment 2026-10-21: the solver knows four tier 3 techniques

Point 12 keeps simple colouring, unique rectangle and chains out of scope as tier 3. The solver now finds
simple colouring, unique rectangle type 1, the X-chain and the XY-chain. The hint text for them is not built yet.
Until it is, the hint plan treats them as tier 3. When only a tier 3 technique applies, the plan uses the fallback of point 9.
The card reveals the empty cell with the fewest candidates. Point 4 does not change.

The step contract of point 13 gains two optional fields. `links` holds the cells of a chain in order.
`groups` holds the two colour groups of simple colouring. The unique rectangle is only valid when the puzzle has one solution.
The solver needs the option `unique: true` for it. The hint plan passes `unique: true` for a game puzzle.
A game puzzle always has exactly one solution. Generated puzzles have one. A scanned puzzle has one when it passes the play gate.
BUG+1 stays out of scope.
[ADR-032](../adr/adr-032-hints-that-teach.md) records the decision.

## Amendment 2026-10-22: the hint plan keeps only the steps that the placement needs

Point 4 says that an elimination leads to the single that it unlocks. The step choice of point 5 is greedy.
It can take an elimination that the single does not need. In 30 000 positions of generated puzzles, it often did:
some plans shrank from 6 steps to 2.

1. **The planner prunes.** After the search reaches a placement, the planner tries the plan without each elimination step.
   It drops the step when every later step is still found unchanged.
2. **The cap applies to the pruned plan.** The search may take up to 24 steps. The plan keeps at most 6. A pruned plan of
   more than 6 steps gives the fallback of point 9.
3. **Equal weights form one rank.** Point 5 says "at the same rank". Techniques with the same Sudoku Explainer weight count
   as one rank. Inside it, a placement comes before an elimination, then the step nearest the selected cell. The tier 1
   weights all differ, so this rule acts only when tier 2 gets hint text.
4. **The random hint is gone.** Until the hint card ships, the Hint tool fills the answer of the plan at once. For a wrong
   entry, it selects that cell. The concept [hints](../00-concepts/hints.md) has the details.

## Amendment 2026-10-22: tier 2 joins the hint plan

The tier 2 techniques now have hint text: the naked and hidden quad, X-wing, swordfish, jellyfish, skyscraper,
two-string kite, XY-wing, XYZ-wing and W-wing. The hint plan uses tier 1 and tier 2. Tier 3 still has no text,
so a board that needs it gets the fallback of point 9.

- Rule 3 of the amendment above now acts. The hidden triple and the skyscraper share the weight 4.0. The XYZ-wing
  and the W-wing share 4.4. Inside each pair, a placement wins, then the step nearest the selected cell.
- On hard positions, where the next digit needs an elimination first, a hint now teaches in 79.1 % of the expert
  cases and 75.0 % of the hard cases. With tier 1 alone, it was 53.8 % and 38.9 %. The record is in
  [the technique coverage](../../research/2026-10-21-technique-coverage.md#hint-coverage).
- The next step for coverage is hint text for the XY-chain. It needs a new amendment, as the amendment of the solver says.

## Amendment 2026-10-22: the hint text is ids with values

[ADR-033](adr-033-translations.md) translates the app. The hint text of the core was English, built from English grammar.

1. `hintMessage(plan, step, rung)` returns a message id and its values. It replaces `hintText`.
2. A value is a number or a typed part: a cell, cells, a unit, cells in a unit, lines, or a list of digits.
3. The app formats the message and each part from its catalogues, in English and Dutch.
4. Point 10 holds in every language: a cell has a row and a column, never "r4c9".

## Amendment 2026-10-22: the card takes the room of the tools, and the strip is gone

The first iPhone test (#243) showed three problems. The card had the height of the keypad, so the text scrolled and
"Learn more" was cut off. The card and the strip only faded, so the layout jumped. "Try it", "I'll do it" and the strip
gave three ways out of a hint where two are enough. This amendment replaces decision 6.

1. **The hint card replaces the tool row and the keypad.** Both stay in the layout under the card, so the grid does
   not move. The card sizes to its content. Its largest height is the height of the tool row plus the keypad. The text
   scrolls only when Dynamic Type makes it taller.
2. **Two ways out.** Close (X) ends the hint and clears the highlight. "Fill it" places the answer. The player who
   wants to find the digit alone closes the card. There is no "Try it", no "I'll do it" and no hint strip.
3. **One main button.** Each card has one filled button: "More help", "Next step", "Fill it" or "Erase it". "Show
   answer" and "Learn more" are text buttons. No button label wraps onto two lines.
4. **Motion.** On open, the tool row and the keypad sink and fade. The card rises into their place. Close does the
   reverse. On a rung change, the card height eases to the new text, and the text cross-fades. The rung dots fill in
   turn. With Reduce Motion, only the fades stay.
5. **The count rules of decision 7 do not change.** Close never counts. A close at the answer rung keeps the count
   that the answer rung made.

Decision 14 holds. The player cannot enter a digit while the card shows, because the keypad is under it. A selection
on the grid keeps the hint open.

## Amendment 2026-10-22: calm highlights with fills only

The developer tested #243 on the iPhone. The grid was too busy during a hint. The focus outline sat on the cell borders,
so borders stacked inside borders. Rings filled a row, a column and a box at once. The target had a thick border, a
ghost digit and the selected ring. The sweep, the pulse and the pop added motion to a full picture. The developer's rule:
keep the current look of the app. This amendment replaces decision 11 and the role entrance of #245.

1. **Fills and the accent colour, no extra lines.** A hint draws no outline, ring, dot or border on the grid. The grid
   lines look the same as without a hint. The only line-shaped mark is the strike on a note.

   | Role | Look |
   | --- | --- |
   | Focus unit | A soft tint, the step of the row and column assist. Two units that overlap give one tint |
   | Pattern cell | A tint one step stronger |
   | Support digit | The digit in the accent colour, on the focus tint |
   | Struck candidate | A bar in the danger tone across the note digit |
   | Target cell | The strongest tint, and a ghost digit at the answer rung |

2. **The meaning does not depend on colour alone.** The fills are lightness steps, and the contrast test keeps each step
   apart. The card text names every cell that the grid marks. A support cell takes the focus tint as well as the accent
   colour. The accent is close to the colour of an entry. In the Colour look, the accent and the givens are both white.
3. **The selected cell steps back.** While a hint is open, the selected fill and its ring hide, as the assist shades do.
   A wrong entry keeps its conflict fill and gets no hint fill.
4. **One short fade.** A role fades in and out in 150 ms. With Reduce Motion it shows at once. The sweep, the pulse, the
   pop and the strike draw are gone.
5. **The card lines up with the grid.** It covers the dock from edge to edge, so it has the width of the grid. The gap
   above it equals the gap above the grid. Its height no longer follows the text. The footer has at most one filled
   button and one text button.
6. **"Learn more" is an inline link** at the end of the text. Its touch target is one line of text, smaller than 44 pt.
   WCAG 2.5.8 allows this for a link inside a sentence. VoiceOver reaches it as an action of the text.

## Amendment 2026-12-15: four rungs for Tectonic

[ADR-036](adr-036-tectonic-second-game.md) adds a second game. Decisions 1 to 9 hold for both games.

1. A Tectonic step has the same four rungs: look, technique, why and answer.
2. Tectonic has six techniques: naked single, hidden single, shared neighbour, naked subset, hidden subset and trial and error.
3. Trial and error has no short why. It shows only the answer rung.
4. A hint that shows the answer counts once, as in decision 7. The ids are `tectonic.technique.*`, apart from the Sudoku ids (ADR-033).

## Amendment 2026-12-22: the Tectonic card names no place

The developer played large Tectonic boards. "Row 14, column 9" made the player count cells.

1. The Tectonic card names no row, column or region number. It says "the marked cell", "the darkest cell" or "the
   shaded area". The grid shows which.
2. A cell that the text talks about alone takes the strongest fill.
3. On a Tectonic board the target takes the fill of the selection and a ring. The hint fills are too close to the
   region tints. The ring is the one exception to "fills only": a fill alone is easy to miss on a large board.
4. A large board brings the cells of the hint to the centre.

The Sudoku card does not change. A screen reader does not read the highlights, so it gets less from the Tectonic card.
