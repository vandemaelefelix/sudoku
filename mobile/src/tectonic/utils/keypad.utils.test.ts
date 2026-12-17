import { makeTectonicLayout } from '@sudoku/core'
import { completeDigits, keyRows } from './keypad.utils'
import { cellSizeIn } from './boardSize.utils'

it('lists the digits 1 to the largest region size (TF-11)', () => {
  // Regions of 2 and 5 cells in a 1 x 7 grid.
  const layout = makeTectonicLayout(1, 7, [0, 0, 1, 1, 1, 1, 1])
  expect(keyRows(layout)).toEqual([[1, 2, 3, 4, 5]])
})

it('breaks a keypad of more than five keys into two rows', () => {
  expect(keyRows(makeTectonicLayout(1, 7, [0, 0, 0, 0, 0, 0, 0]))).toEqual([
    [1, 2, 3, 4, 5],
    [6, 7],
  ])
})

it('takes the largest whole cell side that fits the space', () => {
  expect(cellSizeIn(328, 500, { rows: 5, cols: 4 })).toBe(80)
  expect(cellSizeIn(400, 300, { rows: 11, cols: 9 })).toBe(26)
  expect(cellSizeIn(0, 0, { rows: 5, cols: 4 })).toBe(0)
})

describe('completeDigits (TF-16)', () => {
  // Regions of 2 and 3 cells in a 1 x 5 grid. The solution is 1 2 | 1 2 3.
  const layout = makeTectonicLayout(1, 5, [0, 0, 1, 1, 1])
  const solution = [1, 2, 1, 2, 3]
  const game = (entries: number[]) =>
    ({ layout, solution, givens: [0, 0, 0, 0, 0], entries }) as unknown as Parameters<typeof completeDigits>[0]

  it('is empty on an empty board', () => {
    expect(completeDigits(game([0, 0, 0, 0, 0]))).toEqual([])
  })

  it('marks a digit when every region that can hold it has it', () => {
    // The 3 fits only the large region. The 1 is missing in the large region.
    expect(completeDigits(game([1, 0, 0, 0, 3]))).toEqual([3])
    expect(completeDigits(game([1, 0, 1, 0, 0]))).toEqual([1])
  })

  it('does not count a wrong digit', () => {
    expect(completeDigits(game([1, 0, 2, 0, 0]))).toEqual([])
  })

  it('marks every digit of a solved board', () => {
    expect(completeDigits(game(solution))).toEqual([1, 2, 3])
  })
})
