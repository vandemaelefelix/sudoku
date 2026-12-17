import { listEdges } from './edges'
import { deadEnds, regionsFromThick, repairDeadEnds, splitEdges } from './regions'

/** thick flags for a grid from a list of walls "r,c|r,c". */
function thickFrom(rows: number, cols: number, walls: string[]): boolean[] {
  return listEdges(rows, cols).map((e) => {
    const key = `${e.r},${e.c}|${e.down ? `${e.r + 1},${e.c}` : `${e.r},${e.c + 1}`}`
    return walls.includes(key)
  })
}

describe('regionsFromThick', () => {
  it('splits a 2 x 3 grid at one wall and orders regions by their first cell', () => {
    const thick = thickFrom(2, 3, ['0,0|0,1', '1,0|1,1'])
    expect(regionsFromThick(thick, 2, 3)).toEqual([
      [
        [0, 0],
        [1, 0],
      ],
      [
        [0, 1],
        [0, 2],
        [1, 1],
        [1, 2],
      ],
    ])
  })

  it('makes one region per cell when every edge is thick', () => {
    expect(regionsFromThick(thickFrom(1, 2, ['0,0|0,1']), 1, 2)).toHaveLength(2)
  })
})

describe('deadEnds and repairDeadEnds', () => {
  const rows = 3
  const cols = 3
  // The wall 0,0|0,1 ends at the crossing (1, 1) with no wall to go on.
  const thick = thickFrom(rows, cols, ['0,0|0,1'])

  it('finds the crossing where one wall stops', () => {
    expect(deadEnds(thick, rows, cols)).toEqual([[1, 1]])
  })

  it('flips the edge that is closest to the threshold', () => {
    // Widths: thin 1, thick 5, threshold 3. The wall 0,0|0,1 is 3.2, the edge below it 2.9.
    const widths = listEdges(rows, cols).map((e, k) => (thick[k] ? 3.2 : e.r === 1 && e.c === 0 && !e.down ? 2.9 : 1))
    const result = repairDeadEnds(widths, 3, 4, rows, cols)
    expect(deadEnds(result.thick, rows, cols)).toEqual([])
    expect(result.flipped.filter(Boolean)).toHaveLength(1)
  })

  it('keeps a dead end that costs more to repair than it removes', () => {
    const widths = listEdges(rows, cols).map((_, k) => (thick[k] ? 5 : 1))
    const result = repairDeadEnds(widths, 3, 1, rows, cols)
    expect(result.flipped.filter(Boolean)).toHaveLength(0)
  })
})

describe('splitEdges', () => {
  it('gives a high confidence to clear widths and a low one to a width at the threshold', () => {
    const rows = 2
    const cols = 3
    const thick = thickFrom(rows, cols, ['0,0|0,1', '1,0|1,1'])
    const widths: number[] = listEdges(rows, cols).map((_, k) => (thick[k] ? 6 : 2))
    const clear = splitEdges(widths, rows, cols)!
    expect(Math.min(...clear.confidence)).toBeGreaterThan(0.9)
    widths[thick.indexOf(true)] = 4.1
    const faint = splitEdges(widths, rows, cols)!
    expect(faint.confidence[thick.indexOf(true)]).toBeLessThan(0.8)
  })

  it('gives a dashed line a low confidence', () => {
    const rows = 2
    const cols = 3
    const thick = thickFrom(rows, cols, ['0,0|0,1', '1,0|1,1'])
    const low: number[] = listEdges(rows, cols).map((_, k) => (thick[k] ? 6 : 2))
    const high = [...low]
    const dashed = thick.indexOf(true)
    low[dashed] = 2
    high[dashed] = 6
    expect(splitEdges(low, rows, cols, high)!.confidence[dashed]).toBeLessThanOrEqual(0.2)
  })

  it('gives confidence 0 to an edge that was not measurable', () => {
    const widths = [2, 2, NaN, 6, 6, 2, 2]
    const split = splitEdges(widths, 2, 3)!
    expect(split.confidence[2]).toBe(0)
    expect(split.thick[2]).toBe(true)
  })

  it('returns null for fewer than 2 measurable edges', () => {
    expect(splitEdges([NaN, 2, NaN, NaN, NaN, NaN, NaN], 2, 3)).toBeNull()
  })
})

describe('splitEdges with equal widths', () => {
  it('repairs nothing and is sure of no edge', () => {
    const widths = listEdges(2, 3).map(() => 4)
    const split = splitEdges(widths, 2, 3)!
    expect(split.flipped.some(Boolean)).toBe(false)
    expect(split.confidence.every((c) => c === 0)).toBe(true)
    expect(new Set(split.thick).size).toBe(1)
  })
})
