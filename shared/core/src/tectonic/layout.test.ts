import { describe, expect, it } from 'vitest'
import { layoutFromRegions, makeLayout, makePuzzle, peersOf, regionSizeOf, touching } from './layout'
import { smallLayout } from './small.fixture'

describe('makeLayout', () => {
  it('builds the regions from the region ids', () => {
    const layout = smallLayout()
    expect(layout.regionOf).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1])
    expect(layout.regions).toEqual([
      [0, 1, 2, 3, 4],
      [5, 6, 7, 8],
    ])
  })

  it('rejects a region that is connected only through a corner', () => {
    expect(() => makeLayout(2, 2, [0, 1, 1, 0])).toThrow(/not connected/)
  })

  it('rejects a gap in the region ids', () => {
    expect(() => makeLayout(1, 3, [0, 2, 2])).toThrow(/skip 1/)
  })

  it('rejects a region of more than 9 cells and accepts one of exactly 9', () => {
    expect(() => makeLayout(1, 10, Array(10).fill(0))).toThrow(/more than 9/)
    expect(makeLayout(3, 3, Array(9).fill(0)).regions).toHaveLength(1)
  })

  it('accepts the offered sizes and any size with small regions', () => {
    for (const [rows, cols] of [
      [5, 4],
      [8, 7],
      [11, 9],
      [4, 5],
    ] as const) {
      const regionOf = Array.from({ length: rows * cols }, (_, cell) => Math.floor(cell / cols))
      expect(makeLayout(rows, cols, regionOf).regions).toHaveLength(rows)
    }
  })

  it('rejects a region id above the cell count', () => {
    expect(() => makeLayout(1, 2, [0, 1_000_000_000])).toThrow(RangeError)
  })

  it('rejects an empty grid and a wrong cell count', () => {
    expect(() => makeLayout(0, 3, [])).toThrow(RangeError)
    expect(() => makeLayout(1, 2, [0])).toThrow(RangeError)
  })
})

describe('layoutFromRegions', () => {
  it('numbers the regions by their first cell', () => {
    const layout = layoutFromRegions(1, 3, [
      [[0, 2]],
      [
        [0, 1],
        [0, 0],
      ],
    ])
    expect(layout.regionOf).toEqual([0, 0, 1])
    expect(layout.regions).toEqual([[0, 1], [2]])
  })

  it('rejects a missing cell, a repeated cell and a cell outside the grid', () => {
    expect(() => layoutFromRegions(1, 2, [[[0, 0]]])).toThrow(/in no region/)
    expect(() =>
      layoutFromRegions(1, 2, [
        [
          [0, 0],
          [0, 1],
        ],
        [[0, 1]],
      ]),
    ).toThrow(/two regions/)
    expect(() =>
      layoutFromRegions(2, 2, [
        [
          [0, 0],
          [0, 2],
        ],
      ]),
    ).toThrow(/outside/)
  })
})

describe('makePuzzle', () => {
  it('rejects a given above the size of its region', () => {
    expect(() => makePuzzle(makeLayout(1, 2, [0, 0]), [3, 0])).toThrow(/outside 1 to 2/)
    expect(makePuzzle(makeLayout(1, 2, [0, 0]), [2, 0]).givens).toEqual([2, 0])
  })

  it('rejects a wrong number of givens', () => {
    expect(() => makePuzzle(makeLayout(1, 2, [0, 0]), [1])).toThrow(RangeError)
  })
})

describe('touching and peers', () => {
  it('lists the 8 neighbours of a middle cell and the 3 of a corner', () => {
    expect(touching(3, 3)[4]).toHaveLength(8)
    expect(touching(3, 3)[0]).toEqual([1, 3, 4])
    expect(touching(1, 1)[0]).toEqual([])
  })

  it('adds the region mates that do not touch', () => {
    // A region of a line of 3 cells: the ends do not touch, but they are region mates.
    const layout = makeLayout(1, 4, [0, 0, 0, 1])
    expect(peersOf(layout)[0]).toEqual([1, 2])
    expect(regionSizeOf(smallLayout(), 4)).toBe(5)
  })
})
