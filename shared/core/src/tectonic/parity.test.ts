import { describe, expect, it } from 'vitest'
import parity from './parity.fixture.json'
import { layoutFromRegions, makePuzzle } from './layout'
import { findConflicts } from './rules'
import { solve } from './solver'

type Case = {
  name: string
  rows: number
  cols: number
  regions: [number, number][][]
  givens: [number, number, number][]
  count: number
  solution: number[]
}

// parity.fixture.json holds 12 synthetic puzzles (no photo: ADR-013, SUD-08). The Python generator of the research
// repository (commit 9b5b2b7) made them with generate(rows, cols, Difficulty.MEDIUM, seed=seed) for 5x4 seeds 1 to 3,
// 8x7 seeds 1 and 2 and 11x9 seed 1. For seed 1 of each size it adds the layout without givens and the puzzle with its
// first given removed. Those have two solutions, and Python found the stored one first. SUD-04 keeps the file inside
// core, so the test can import it.
describe('the solver agrees with the Python solver', () => {
  it.each(parity as unknown as Case[])('$name', (item) => {
    const layout = layoutFromRegions(item.rows, item.cols, item.regions)
    const givens = Array.from({ length: item.rows * item.cols }, () => 0)
    for (const [row, col, digit] of item.givens) givens[row * item.cols + col] = digit
    const result = solve(makePuzzle(layout, givens))
    expect(result.count).toBe(item.count)
    expect(result.solution).toEqual(item.solution)
    expect(findConflicts(layout, item.solution)).toEqual([])
  })
})
