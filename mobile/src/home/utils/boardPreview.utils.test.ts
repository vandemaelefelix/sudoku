import { CUSTOM_SIDE_MAX, CUSTOM_SIDE_MIN } from '@/home/constants/customTectonic.constants'
import {
  cellSide,
  halfFor,
  lineProgress,
  ringGroups,
  sideFor,
  tintAlpha,
  waveLength,
  waveStagger,
} from './boardPreview.utils'

const MAX_HALF = 130
const sides = Array.from({ length: CUSTOM_SIDE_MAX - CUSTOM_SIDE_MIN + 1 }, (_, i) => CUSTOM_SIDE_MIN + i)

describe('the size of the board in its box', () => {
  it('fills the box at the largest side, and keeps a small grid from being tiny', () => {
    expect(halfFor(CUSTOM_SIDE_MAX, MAX_HALF)).toBeCloseTo(MAX_HALF)
    expect(halfFor(CUSTOM_SIDE_MIN, MAX_HALF)).toBeCloseTo((MAX_HALF * 34) / 166)
    // Linear growth would give a 2 x 2 grid a tenth of the box.
    expect(halfFor(8, MAX_HALF)).toBeGreaterThan((MAX_HALF * 8) / CUSTOM_SIDE_MAX)
  })

  it('gives the default 8 rows more than half of the box', () => {
    expect(halfFor(8, MAX_HALF)).toBeGreaterThan(MAX_HALF * 0.55)
  })

  it('gives back the side of each half size, and clamps beyond the ends', () => {
    for (const side of sides) expect(sideFor(halfFor(side, MAX_HALF), MAX_HALF)).toBe(side)
    expect(sideFor(-50, MAX_HALF)).toBe(CUSTOM_SIDE_MIN)
    expect(sideFor(2 * MAX_HALF, MAX_HALF)).toBe(CUSTOM_SIDE_MAX)
  })

  it('takes the cell side from the longer side', () => {
    expect(cellSide(8, 5, MAX_HALF)).toBe(cellSide(8, 8, MAX_HALF))
    expect(cellSide(8, 5, MAX_HALF)).toBeCloseTo((2 * halfFor(8, MAX_HALF)) / 8)
  })
})

describe('ringGroups', () => {
  // 3 x 3: the middle column is one area, the left and the right column are one area each.
  const layout = { rows: 3, cols: 3, regionOf: [0, 1, 2, 0, 1, 2, 0, 1, 2], regions: [] }
  const groups = ringGroups(layout, [0, 1, 2])

  it('orders the cells in rings outward from the middle, each cell once with the tint of its area', () => {
    expect(groups.map((group) => group.ring)).toEqual([0, 1, 1.5])
    expect(groups.flatMap((group) => group.cells.map((cell) => cell.cell)).sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8,
    ])
    expect(groups[0]!.cells).toEqual([{ cell: 4, tint: 1 }])
  })

  it('gives a wall to each edge between two areas, in cell units, and none inside an area', () => {
    const walls = groups.flatMap((group) => group.walls)
    expect(walls).toHaveLength(6)
    expect(walls).toContainEqual([1, 0, 1, 1])
    expect(walls).toContainEqual([2, 2, 2, 3])
  })
})

describe('the wave from the middle', () => {
  const stagger = waveStagger(8, 7)

  it('shows a near ring before a far ring, and each tint before its lines', () => {
    expect(tintAlpha(100, 0, stagger)).toBeGreaterThan(tintAlpha(100, 3, stagger))
    expect(tintAlpha(100, 2, stagger)).toBeGreaterThan(lineProgress(100, 2, stagger))
  })

  it('has every tint and line in full at its length', () => {
    const end = waveLength(5, stagger)
    expect(tintAlpha(end, 5, stagger)).toBe(1)
    expect(lineProgress(end, 5, stagger)).toBe(1)
    expect(tintAlpha(0, 0, stagger)).toBe(0)
  })

  it('takes about the same time for a large grid as for a small one', () => {
    expect(waveLength(Math.hypot(49, 49) / 2, waveStagger(50, 50))).toBeLessThan(1500)
  })
})
