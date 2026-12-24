import { createTectonicGame } from '@sudoku/core'
import { generateTectonic } from '@modules/tectonic-generator'

it('builds the puzzle from the request and the answer of the Rust code', async () => {
  const puzzle = await generateTectonic(3, 8, 7, 'medium')
  expect(puzzle).toMatchObject({ seed: 3, rows: 8, cols: 7, maxRegionSize: 5, requested: 'medium', level: 'medium' })
  expect(puzzle.hardSteps).toBeGreaterThan(0)
  expect(puzzle.layout.regionOf).toHaveLength(56)
  puzzle.givens.forEach((digit, cell) => expect([0, puzzle.solution[cell]]).toContain(digit))
})

it.each([1, 2, 7])('gives the real level of a level miss, seed %d', async (seed) => {
  const puzzle = await generateTectonic(seed, 2, 2, 'expert', { maxRegionSize: 4 })
  expect(puzzle).toMatchObject({ requested: 'expert', level: 'easy' })
})

it('uses the default maximum region size of the grid, and the one that the caller asks', async () => {
  expect((await generateTectonic(1, 13, 5, 'easy')).maxRegionSize).toBe(6)
  expect((await generateTectonic(1, 5, 4, 'easy', { maxRegionSize: 4 })).maxRegionSize).toBe(4)
})

it.each([
  [-1, 5, 4, 5],
  [1.5, 5, 4, 5],
  [2 ** 31, 5, 4, 5],
  [1, 1, 4, 5],
  [1, 5, 51, 5],
  [1, 5.5, 4, 5],
  [1, 5, 4, 10],
  [1, 9, 8, 4],
])('rejects seed %d, %d x %d, region size %d with a RangeError', async (seed, rows, cols, maxRegionSize) => {
  await expect(generateTectonic(seed, rows, cols, 'easy', { maxRegionSize })).rejects.toThrow(RangeError)
})

it('rejects a level that does not exist', async () => {
  await expect(generateTectonic(1, 5, 4, 'wild' as 'easy')).rejects.toThrow(RangeError)
})

// The solution passes the rules of the TypeScript core, so 2500 cells cross WebAssembly without a cut.
it('makes the largest grid, 50 x 50', async () => {
  const puzzle = await generateTectonic(1, 50, 50, 'easy')
  expect(createTectonicGame(puzzle).solution).toHaveLength(2500)
})
