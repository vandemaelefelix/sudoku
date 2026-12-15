import { describe, expect, it } from 'vitest'
import { createRandom } from '../common/random'
import { colourRegions, regionNeighbours, TINT_COUNT } from './colouring'
import { randomFilledLayout } from './generator'
import { layoutFromRegions, type Layout } from './layout'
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

  it('returns null when the tints do not suffice', () => {
    const layout = layoutFromRegions(2, 2, [[[0, 0]], [[0, 1]], [[1, 0]], [[1, 1]]])
    expect(colourRegions(layout, 3)).toBeNull()
  })

  it('never gives touching regions the same tint, at every offered size', () => {
    const all = layouts()
    expect(all.length).toBeGreaterThan(SEEDS)
    for (const layout of all) {
      const tints = colourRegions(layout, TINT_COUNT)
      expect(tints).not.toBeNull()
      const neighbours = regionNeighbours(layout)
      tints!.forEach((tint, region) => {
        expect(tint).toBeLessThan(TINT_COUNT)
        for (const next of neighbours[region]!) expect(tints![next]).not.toBe(tint)
      })
    }
  })

  it('is the same for the same layout', () => {
    const layout = layouts()[0]!
    expect(colourRegions(layout, TINT_COUNT)).toEqual(colourRegions(layout, TINT_COUNT))
  })
})
