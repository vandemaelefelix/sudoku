# Tectonic generator: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development. Agent-written.

**Goal:** Carve Tectonic puzzles fast, and keep the number of hard steps in a set range.

**Architecture:** An incremental solver replaces the whole-board check inside carving. The generator then re-carves
patches to reach Hard or Expert, and chooses among candidates by their number of hard steps.

**Tech stack:** TypeScript in `shared/core/src/tectonic/`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-tectonic-generator-design.md`

## Global constraints

- Read `AGENTS.md`. Obey its comment rules, Simplified Technical English and `SUD-xx` rules.
- The same input gives the same puzzle on every device. Use only the `Random` of `common/random`.
- No new dependency. No change to `techniques.ts` behaviour, to Sudoku, or to `mobile/` sources.
- Do not commit or push. The controller reviews the working tree.
- Before a task is done: `just lint`, `just typecheck`, `just test-changed`.
- The prototype is in `C:\Users\vande\AppData\Local\Temp\claude\s\732050342918\scratchpad\opus-research\`. It is
  unreviewed. Read it, do not copy its style.

---

### Task 1: Incremental solver

**Files:** create `shared/core/src/tectonic/carver.ts` and `carver.test.ts`. Prototype: `engine.ts`.

**Produces:**

```ts
export type Carver = {
  /** Removes the given when the techniques up to the level still solve the board. False leaves the board as it was. */
  remove(cell: number): { removed: boolean; needed: Level }
  /** Gives the cell its solution digit again. */
  restore(cell: number): void
  givens(): number[]
}
export function createCarver(layout: Layout, solution: readonly number[], level: Level): Carver
```

`needed` is the hardest technique level that the check of this removal used. It is `easy` when `removed` is false.

- [ ] Write the differential test first. It runs `createCarver` and the present check on the same order:

```ts
const oracle = (layout: Layout, solution: readonly number[], level: Level, order: readonly number[]) => {
  const givens = [...solution]
  return order.map((cell) => {
    const kept = givens[cell]!
    if (kept === 0) return false
    givens[cell] = 0
    if (solvableUpTo({ layout, givens }, level)) return true
    givens[cell] = kept
    return false
  })
}
```

  Compare the answer of every removal, not only the final givens. Cover the four levels, region sizes 4 to 9, sizes
  5x4, 8x7, 11x9 and 16x16, and at least 5 seeds each at the small sizes.
- [ ] Add a case that restores a 5x5 patch, removes it again in a new order, and compares each answer with the oracle.
- [ ] Run the test. It fails because `createCarver` does not exist.
- [ ] Port the engine: each eliminated digit stores its step; a removal retracts the dependent facts, propagates with
  worklists, and rolls back on failure. Split the file if it passes about 300 lines.
- [ ] Run the test until every answer is equal. A difference is a bug in the carver, never in the oracle.

### Task 2: Carve with the carver

**Files:** modify `generator.ts` (`carveGivens`), `generator.test.ts`.

**Consumes:** `createCarver`.

- [ ] Before the change, record a snapshot of `generate` for seeds 1 to 3 at the preset sizes, four levels, and at
  16x16. It must include a miss that uses `reveal` (`generateAtLevel(1, 5, 4, 'easy', { maxAttempts: 1, carveLevel: 'expert' })`).
- [ ] Replace the body of `carveGivens` with the carver. Do not change the random stream: one `shuffled` call.
- [ ] Run the tests. The snapshot must not change.
- [ ] Delete the snapshot test at the end of the task, because Task 3 changes the puzzles on purpose.

### Task 3: Reach the level by patches

**Files:** modify `generator.ts`, `generator.test.ts`.

**Consumes:** `Carver.remove(cell).needed`, `Carver.restore`.

- [ ] Write a failing test: at 16x16, region size 6, level `hard`, seeds 1 to 5 all give `level === 'hard'` with
  `{ maxAttempts: 1 }`.
- [ ] For `hard` and `expert` only: when no removal returned `needed === carveLevel`, pick a random cell, restore the
  5x5 patch around it (cut off at the edges), and remove the patch cells again in a shuffled order.
- [ ] Stop at the first removal with `needed === carveLevel`, after the whole patch. Stop after `PATCH_LIMIT = 300` patches.
- [ ] Do not lower the level of later removals.
- [ ] Easy and Medium use the same random stream as before. Add a test that says so.

### Task 4: Range of hard steps

**Files:** modify `grade.ts`, `generator.ts`; create `stepRanges.ts`, `stepRanges.test.ts`, `shared/core/bench/measureStepRanges.bench.ts`.

**Produces:**

```ts
/** Steps that are not a naked or hidden single, per 100 cells. */
export function hardStepsPer100(puzzle: Puzzle): number
export type StepRange = readonly [low: number, high: number]
/** Undefined for easy. */
export function stepRange(level: Level, maxRegionSize: number): StepRange | undefined
```

- [ ] Test `hardStepsPer100`: 0 for an easy puzzle, above 0 for a medium one.
- [ ] Count in one place with `solveByTechnique`: add `hardSteps` to its result. Do not write a second solve loop.
- [ ] Write the measure bench. It generates at least 200 single candidates per level and region size (4 to 9; 4 only
  up to 64 cells) at 8x7, 11x9 and 16x16, and prints the 25th and 75th percentile.
- [ ] Run it and put the numbers in `stepRanges.ts`. Say in a comment that the bench made them.
- [ ] In `generateAtLevel`: an easy request keeps the present loop. Otherwise return the first candidate with the
  right level and a count in the range. Among candidates with the right level, keep the one closest to the range.
  Stop after `MAX_CANDIDATES = 10` of them. A wrong level follows the present `fallbackRank` rule.
- [ ] Test: the same input twice gives the same puzzle; the reported level equals `gradePuzzle`; each puzzle has one
  solution (`solve`).

### Task 5: Records and measurement

**Files:** `shared/core/bench/generateTectonic.bench.ts`, ADR-036, `00-DECISIONS.md`, `09-architecture-decisions.md`,
`12-glossary.md`.

- [ ] Bench: preset sizes, 16x16 and 25x25 with region sizes 6 and 9, and 50x50. Print time (median, slowest), level
  hits and range hits.
- [ ] ADR-036 amendment: the incremental solver, the patches, the ranges, and that a seed gives another puzzle. Put
  the bench numbers in it, and say that no number comes from a phone.
- [ ] One line each in `00-DECISIONS.md` and `09-architecture-decisions.md`.
- [ ] Glossary: "hard step", "carver". Check that every relative link resolves.
