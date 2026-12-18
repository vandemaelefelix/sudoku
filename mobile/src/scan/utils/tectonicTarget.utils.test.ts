import { tectonicBoardRect } from './tectonicTarget.utils'

const reserve = { top: 100, bottom: 120, side: 20 }

it('centres a board with square cells between the header and the button', () => {
  const rect = tectonicBoardRect({ width: 400, height: 800 }, reserve, { rows: 5, cols: 4 })
  // The width allows (360 - 8) / 4 = 88 and the height (580 - 8) / 5 = 114: the cell is 88.
  expect(rect).toEqual({ x: 24, y: 100 + (580 - 440) / 2, width: 352, height: 440 })
})

it('keeps the board inside the space, whatever the aspect', () => {
  for (const [rows, cols] of [
    [14, 3],
    [3, 14],
    [8, 7],
    [11, 9],
  ] as const) {
    const rect = tectonicBoardRect({ width: 400, height: 800 }, reserve, { rows, cols })
    expect(rect.x).toBeGreaterThanOrEqual(reserve.side)
    expect(rect.x + rect.width).toBeLessThanOrEqual(400 - reserve.side)
    expect(rect.y).toBeGreaterThanOrEqual(reserve.top)
    expect(rect.y + rect.height).toBeLessThanOrEqual(800 - reserve.bottom)
    expect(rect.width / cols).toBeCloseTo(rect.height / rows)
  }
})

it('gives a square in the middle before the view has a size', () => {
  const rect = tectonicBoardRect({ width: 400, height: 0 }, reserve, { rows: 5, cols: 5 })
  expect(rect.width).toBe(rect.height)
})
