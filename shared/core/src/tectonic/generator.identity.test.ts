import { describe, expect, it } from 'vitest'
import { LEVELS } from '../common/level'
import { generate } from './generator'
import { TECTONIC_SIZES } from './sizes'

// A puzzle is its seed, size and level, with no generator version (ADR-036). A change in this snapshot breaks that.
describe('the puzzles of the offered sizes', () => {
  it.each(TECTONIC_SIZES.map((size) => [size.rows, size.cols] as const))(
    'stay the same at %i x %i',
    (rows, cols) => {
      const lines = LEVELS.flatMap((level) =>
        [1, 2, 3].map((seed) => {
          const puzzle = generate(seed, rows, cols, level)
          return `${seed} ${level} ${puzzle.level} ${puzzle.givens.join('')} ${puzzle.layout.regionOf.join('.')}`
        }),
      )
      expect(lines).toMatchSnapshot()
    },
    60_000,
  )
})
