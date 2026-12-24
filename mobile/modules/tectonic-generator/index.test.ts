import { generateTectonic } from '@modules/tectonic-generator'
import { native } from '@modules/tectonic-generator/native'
import { loadGenerator } from '@modules/tectonic-generator/wasm.testkit'

const generate = loadGenerator()

beforeEach(() => {
  jest.mocked(native.generate).mockImplementation(async (...request) => generate(...request))
})

it('builds the puzzle from the request and the answer of the Rust code', async () => {
  const puzzle = await generateTectonic(3, 8, 7, 'medium')
  expect(puzzle).toMatchObject({ seed: 3, rows: 8, cols: 7, maxRegionSize: 5, requested: 'medium', level: 'medium' })
  expect(puzzle.hardSteps).toBeGreaterThan(0)
  expect(puzzle.layout.regionOf).toHaveLength(56)
  puzzle.givens.forEach((digit, cell) => expect([0, puzzle.solution[cell]]).toContain(digit))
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
  [1, 5, 26, 5],
  [1, 5.5, 4, 5],
  [1, 5, 4, 10],
  [1, 9, 8, 4],
])('rejects seed %d, %d x %d, region size %d with a RangeError', async (seed, rows, cols, maxRegionSize) => {
  await expect(generateTectonic(seed, rows, cols, 'easy', { maxRegionSize })).rejects.toThrow(RangeError)
})

it('rejects a level that does not exist', async () => {
  await expect(generateTectonic(1, 5, 4, 'wild' as 'easy')).rejects.toThrow(RangeError)
})
