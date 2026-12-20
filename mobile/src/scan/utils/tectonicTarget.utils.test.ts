import { tectonicBoardRect } from './tectonicTarget.utils'

const space = { x: 20, y: 100, width: 360, height: 580 }

it('centres a board with square cells in the space, and adds the frame to the cells', () => {
  const rect = tectonicBoardRect({ width: 400, height: 800 }, space, { rows: 5, cols: 4 }, 2)
  // The width allows (360 - 8) / 4 = 88 and the height (580 - 8) / 5 = 114: the cell is 88.
  expect(rect).toEqual({ x: 20 + (360 - 356) / 2, y: 100 + (580 - 444) / 2, width: 356, height: 444 })
})

it('keeps the board inside the space, whatever the aspect', () => {
  for (const [rows, cols] of [
    [14, 3],
    [3, 14],
    [8, 7],
    [11, 9],
  ] as const) {
    const rect = tectonicBoardRect({ width: 400, height: 800 }, space, { rows, cols }, 2)
    expect(rect.x).toBeGreaterThanOrEqual(space.x)
    expect(rect.x + rect.width).toBeLessThanOrEqual(space.x + space.width)
    expect(rect.y).toBeGreaterThanOrEqual(space.y)
    expect(rect.y + rect.height).toBeLessThanOrEqual(space.y + space.height)
    expect((rect.width - 4) / cols).toBeCloseTo((rect.height - 4) / rows)
  }
})

it('gives a square in the middle before the space has a size', () => {
  const rect = tectonicBoardRect({ width: 400, height: 0 }, { ...space, height: 0 }, { rows: 5, cols: 5 }, 2)
  expect(rect.width).toBe(rect.height)
})
