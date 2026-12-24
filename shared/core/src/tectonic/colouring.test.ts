import { describe, expect, it } from 'vitest'
import { createRandom } from '../common/random'
import { colourRegions, isProperColouring, regionNeighbours, TINT_COUNT } from './colouring'
import { randomFilledLayout } from './generator'
import { layoutFromRegions, makeLayout, type Layout } from './layout'
import { TECTONIC_SIZES } from './sizes'

const SEEDS = 50

function layouts(): Layout[] {
  const result: Layout[] = []
  for (const { rows, cols } of TECTONIC_SIZES) {
    for (let seed = 0; seed < SEEDS; seed++) {
      const built = randomFilledLayout(rows, cols, createRandom(seed))
      if (built !== null) result.push(built.layout)
    }
  }
  return result
}

// Found by a search over random partitions: the greedy DSATUR order needs a sixth tint here, but five suffice.
const greedyFails = (): Layout =>
  makeLayout(
    9,
    9,
    [
      0, 0, 0, 1, 2, 2, 3, 3, 4, 0, 5, 5, 1, 6, 6, 7, 7, 8, 9, 5, 10, 10, 6, 6, 7, 11, 11, 9, 9, 10, 10, 6, 12, 13, 14,
      14, 15, 9, 16, 16, 17, 17, 18, 18, 19, 15, 20, 21, 22, 17, 23, 18, 24, 19, 25, 26, 27, 28, 23, 23, 29, 24, 30, 31,
      26, 27, 27, 32, 23, 29, 24, 30, 33, 33, 34, 34, 32, 32, 35, 35, 36,
    ],
  )

describe('regionNeighbours', () => {
  it('counts a corner contact as touching', () => {
    // 2 x 2: the regions 0 and 1 are side by side on the top row. The cell (1, 0) is region 2, the cell (1, 1) region 3.
    const layout = layoutFromRegions(2, 2, [[[0, 0]], [[0, 1]], [[1, 0]], [[1, 1]]])
    expect(regionNeighbours(layout)).toEqual([
      [1, 2, 3],
      [0, 2, 3],
      [0, 1, 3],
      [0, 1, 2],
    ])
  })
})

describe('colourRegions', () => {
  it('gives one region one tint', () => {
    const layout = layoutFromRegions(1, 2, [
      [
        [0, 0],
        [0, 1],
      ],
    ])
    expect(colourRegions(layout, 1)).toEqual([0])
  })

  it('gives four corner-touching regions four different tints', () => {
    const layout = layoutFromRegions(2, 2, [[[0, 0]], [[0, 1]], [[1, 0]], [[1, 1]]])
    expect(new Set(colourRegions(layout, 4)).size).toBe(4)
  })

  it('still returns a tint for each region when the tints do not suffice', () => {
    const layout = layoutFromRegions(2, 2, [[[0, 0]], [[0, 1]], [[1, 0]], [[1, 1]]])
    const tints = colourRegions(layout, 3)
    expect(tints).toHaveLength(4)
    for (const tint of tints) expect(tint).toBeLessThan(3)
  })

  it('colours with five tints a layout where the greedy order fails', () => {
    const layout = greedyFails()
    const tints = colourRegions(layout, TINT_COUNT)
    expect(isProperColouring(layout, tints)).toBe(true)
    for (const tint of tints) expect(tint).toBeLessThan(TINT_COUNT)
  })

  it('gives up the exact search after the steps that the caller allows', () => {
    const layout = greedyFails()
    const tints = colourRegions(layout, TINT_COUNT, 0)
    expect(tints).toHaveLength(layout.regions.length)
    // The last resort paints it, so the tints are not the ones of the exact search.
    expect(tints).not.toEqual(colourRegions(layout, TINT_COUNT))
  })

  it('never gives touching regions the same tint, at every offered size', () => {
    const all = layouts()
    expect(all.length).toBeGreaterThan(SEEDS)
    for (const layout of all) {
      const tints = colourRegions(layout, TINT_COUNT)
      const neighbours = regionNeighbours(layout)
      tints.forEach((tint, region) => {
        expect(tint).toBeLessThan(TINT_COUNT)
        for (const next of neighbours[region]!) expect(tints[next]).not.toBe(tint)
      })
    }
  })

  it('is the same for the same layout', () => {
    const layout = layouts()[0]!
    expect(colourRegions(layout, TINT_COUNT)).toEqual(colourRegions(layout, TINT_COUNT))
  })
})
