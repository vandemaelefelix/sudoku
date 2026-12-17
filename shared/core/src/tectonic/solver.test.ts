import { describe, expect, it } from 'vitest'
import { makeLayout, makePuzzle } from './layout'
import { solve } from './solver'
import { SMALL_GIVENS, SMALL_SOLUTION, smallLayout } from './small.fixture'

describe('solve', () => {
  it('returns the one solution of a puzzle with one solution', () => {
    expect(solve(makePuzzle(smallLayout(), SMALL_GIVENS))).toEqual({ count: 1, solution: SMALL_SOLUTION })
  })

  it('returns a full grid as its own solution', () => {
    expect(solve(makePuzzle(smallLayout(), SMALL_SOLUTION))).toEqual({ count: 1, solution: SMALL_SOLUTION })
  })

  it('stops at the limit when there are several solutions', () => {
    const puzzle = makePuzzle(
      smallLayout(),
      Array.from({ length: 9 }, () => 0),
    )
    expect(solve(puzzle).count).toBe(2)
    expect(solve(puzzle, 1).count).toBe(1)
    expect(solve(puzzle, 5).count).toBeGreaterThan(2)
  })

  it('returns zero when the givens break a rule', () => {
    // Cells 0 and 4 touch on the diagonal but are in the same region, so 1 twice is an error.
    expect(solve(makePuzzle(smallLayout(), [1, 0, 0, 0, 1, 0, 0, 0, 0]))).toEqual({ count: 0 })
    // Cells 2 and 5 touch in two regions with the same digit.
    expect(solve(makePuzzle(smallLayout(), [0, 0, 3, 0, 0, 3, 0, 0, 0]))).toEqual({ count: 0 })
  })

  it('returns zero when a digit repeats in a region', () => {
    expect(solve(makePuzzle(makeLayout(1, 3, [0, 0, 0]), [1, 0, 1]))).toEqual({ count: 0 })
  })

  it('returns zero when four touching cells need more digits than their regions offer', () => {
    // Two regions of 2 cells each, and all four cells touch: they need 4 different digits, the regions offer 2.
    const layout = makeLayout(2, 2, [0, 1, 0, 1])
    expect(solve(makePuzzle(layout, [0, 0, 0, 0]), 10)).toEqual({ count: 0 })
  })

  it('throws for a limit below 1', () => {
    expect(() => solve(makePuzzle(smallLayout(), SMALL_GIVENS), 0)).toThrow(RangeError)
  })

  it('solves regions of one cell: each holds 1, and touching cells then clash', () => {
    expect(solve(makePuzzle(makeLayout(1, 1, [0]), [0]))).toEqual({ count: 1, solution: [1] })
    expect(solve(makePuzzle(makeLayout(1, 2, [0, 1]), [0, 0]))).toEqual({ count: 0 })
  })

  it('solves regions that meet at a border', () => {
    // Two regions of 2 cells side by side. Cells 1 and 2 touch, so they differ.
    const result = solve(makePuzzle(makeLayout(1, 4, [0, 0, 1, 1]), [0, 0, 0, 0]), 5)
    expect(result.count).toBe(2)
    expect(result.solution).toEqual([1, 2, 1, 2])
  })
})
