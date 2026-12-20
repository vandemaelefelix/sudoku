import { makeTectonicLayout } from '@sudoku/core'
import { completeRegions, newlyCompleteRegions } from './region.utils'

// Regions of 2 and 3 cells in a 1 x 5 grid. The solution is 1 2 | 1 2 3.
const layout = makeTectonicLayout(1, 5, [0, 0, 1, 1, 1])
const solution = [1, 2, 1, 2, 3]
const game = (entries: number[], givens = [0, 0, 0, 0, 0]) =>
  ({ layout, solution, givens, entries }) as unknown as Parameters<typeof completeRegions>[0]

it('lists the regions that hold only correct digits', () => {
  expect(completeRegions(game([0, 0, 0, 0, 0]))).toEqual([])
  expect(completeRegions(game([1, 2, 1, 2, 0]))).toEqual([0])
  expect(completeRegions(game([1, 2, 1, 2, 3]))).toEqual([0, 1])
})

it('counts a given as a correct digit', () => {
  expect(completeRegions(game([0, 2, 0, 0, 0], [1, 0, 0, 0, 0]))).toEqual([0])
})

it('does not count a wrong digit', () => {
  expect(completeRegions(game([2, 1, 0, 0, 0]))).toEqual([])
})

it('lists the regions that the change completed, not those complete before', () => {
  const before = game([1, 2, 1, 2, 0])
  const after = game([1, 2, 1, 2, 3])
  expect(newlyCompleteRegions(before, after)).toEqual([1])
  expect(newlyCompleteRegions(after, after)).toEqual([])
  expect(newlyCompleteRegions(after, before)).toEqual([])
})
