import { cellSizeIn } from './tectonicBoardSize.utils'

it('takes the largest whole cell side that fits the space', () => {
  expect(cellSizeIn(328, 500, { rows: 5, cols: 4 })).toBe(80)
  expect(cellSizeIn(400, 300, { rows: 11, cols: 9 })).toBe(26)
  expect(cellSizeIn(0, 0, { rows: 5, cols: 4 })).toBe(0)
})
