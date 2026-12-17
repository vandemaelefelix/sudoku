import { describe, expect, it } from 'vitest'
import { computeCandidates } from './candidates'
import { findConflicts, isComplete } from './rules'
import { SMALL_GIVENS, SMALL_SOLUTION, smallLayout } from './small.fixture'

const layout = smallLayout()
const kinds = (board: number[]) => findConflicts(layout, board).map((conflict) => conflict.kind)

describe('findConflicts', () => {
  it('finds none on the solution and on the givens', () => {
    expect(findConflicts(layout, SMALL_SOLUTION)).toEqual([])
    expect(findConflicts(layout, SMALL_GIVENS)).toEqual([])
  })

  it('reports a digit that repeats in a region once, not as a touching pair', () => {
    expect(findConflicts(layout, [1, 4, 3, 1, 5, 0, 3, 0, 4])).toEqual([
      { kind: 'regionDuplicate', cells: [0, 3], digit: 1 },
    ])
  })

  it('reports equal digits in two touching regions, also on the diagonal', () => {
    expect(findConflicts(layout, [0, 0, 3, 0, 0, 3, 0, 0, 0])).toEqual([{ kind: 'touching', cells: [2, 5], digit: 3 }])
    // Cells 4 (region 0) and 8 (region 1) touch on the diagonal.
    expect(kinds([0, 0, 0, 0, 4, 0, 0, 0, 4])).toEqual(['touching'])
  })

  it('does not report equal digits that do not touch and share no region', () => {
    expect(kinds([1, 0, 0, 0, 0, 0, 0, 0, 1])).toEqual([])
  })

  it('reports a digit above the size of its region', () => {
    expect(findConflicts(layout, [0, 0, 0, 0, 0, 0, 0, 0, 5])).toEqual([{ kind: 'outOfRange', cells: [8], digit: 5 }])
  })

  it('throws for a board of the wrong length', () => {
    expect(() => findConflicts(layout, [0, 0])).toThrow(RangeError)
  })
})

describe('isComplete', () => {
  it('is true for the solution only', () => {
    expect(isComplete(layout, SMALL_SOLUTION)).toBe(true)
    expect(isComplete(layout, SMALL_GIVENS)).toBe(false)
    expect(isComplete(layout, [1, 4, 3, 1, 5, 2, 3, 1, 4])).toBe(false)
  })

  it('is false for a board of the wrong length', () => {
    expect(isComplete(layout, [])).toBe(false)
    expect(isComplete(layout, SMALL_SOLUTION.slice(0, -1))).toBe(false)
    expect(isComplete(layout, [...SMALL_SOLUTION, 1])).toBe(false)
  })
})

describe('computeCandidates', () => {
  it('offers 1 to the region size, less the digits of the region and the touching cells', () => {
    const candidates = computeCandidates(layout, SMALL_GIVENS)
    // Cell 3 is in the region of 5. The region holds 1, 4, 3, 5. Cell 6 (3) touches it.
    expect(candidates[3]).toEqual([2])
    // Cell 5 is in the region of 4. Its region holds 3 and 4. Cell 4 (5) is out of range, cell 2 (3) touches it.
    expect(candidates[5]).toEqual([1, 2])
  })

  it('has no candidate for a cell with a digit', () => {
    expect(computeCandidates(layout, SMALL_SOLUTION).every((cell) => cell.length === 0)).toBe(true)
  })

  it('never offers a digit above the region size', () => {
    const candidates = computeCandidates(
      layout,
      Array.from({ length: 9 }, () => 0),
    )
    expect(candidates[0]).toEqual([1, 2, 3, 4, 5])
    expect(candidates[8]).toEqual([1, 2, 3, 4])
  })
})
