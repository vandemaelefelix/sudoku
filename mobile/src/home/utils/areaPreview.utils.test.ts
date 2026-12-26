import { growAreas } from './areaPreview.utils'

function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
}

function neighbours(cell: number, rows: number, cols: number): number[] {
  const r = Math.floor(cell / cols)
  const c = cell % cols
  return [r > 0 && cell - cols, r < rows - 1 && cell + cols, c > 0 && cell - 1, c < cols - 1 && cell + 1].filter(
    (next): next is number => next !== false,
  )
}

function isConnected(cells: readonly number[], rows: number, cols: number): boolean {
  const members = new Set(cells)
  const seen = new Set([cells[0]!])
  for (const cell of seen) {
    for (const next of neighbours(cell, rows, cols)) if (members.has(next)) seen.add(next)
  }
  return seen.size === members.size
}

describe.each([
  [2, 2, 5],
  [8, 7, 5],
  [11, 9, 9],
  [25, 25, 4],
  [50, 50, 9],
])('a grid of %i by %i with areas up to %i', (rows, cols, max) => {
  const layouts = [1, 2, 3, 4, 5].map((seed) => growAreas(rows, cols, max, seeded(seed)))

  it('puts each cell in one area', () => {
    for (const { regionOf, regions } of layouts) {
      expect(regionOf).toHaveLength(rows * cols)
      expect(regions.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: rows * cols }, (_, cell) => cell))
      regions.forEach((cells, id) => cells.forEach((cell) => expect(regionOf[cell]).toBe(id)))
    }
  })

  it('keeps each area connected by its sides and no bigger than the maximum, with at least one that big', () => {
    for (const { regions } of layouts) {
      expect(regions.every((cells) => isConnected(cells, rows, cols))).toBe(true)
      expect(Math.max(...regions.map((cells) => cells.length))).toBe(Math.min(max, rows * cols))
    }
  })
})

it('makes other areas for another random source', () => {
  expect(growAreas(8, 7, 5, seeded(1)).regionOf).not.toEqual(growAreas(8, 7, 5, seeded(2)).regionOf)
})
