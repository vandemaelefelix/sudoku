import { makeTectonicLayout } from '@sudoku/core'
import { keyRows } from './keypad.utils'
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
