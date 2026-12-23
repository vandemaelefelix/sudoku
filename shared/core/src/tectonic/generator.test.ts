import { describe, expect, it, vi } from 'vitest'
import { LEVELS, type Level } from '../common/level'
import { candidateLimit, generate, generateAtLevel } from './generator'
import { gradePuzzle, hardStepsPer100 } from './grade'
import { isComplete } from './rules'
import {
  defaultMaxRegionSize,
  isAllowedPair,
  isPresetGame,
  TECTONIC_PRESET_MAX_REGION_SIZE,
  TECTONIC_SIZES,
} from './sizes'
import { solve } from './solver'
import { stepRange } from './stepRanges'

vi.mock('./grade', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./grade')>()
  return { ...actual, hardStepsPer100: vi.fn<typeof actual.hardStepsPer100>(actual.hardStepsPer100) }
})

const check = (puzzle: ReturnType<typeof generate>) => {
  const { layout, givens, solution } = puzzle
  expect(isComplete(layout, solution)).toBe(true)
  givens.forEach((digit, cell) => expect(digit === 0 || digit === solution[cell]).toBe(true))
  expect(solve({ layout, givens })).toEqual({ count: 1, solution })
  expect(gradePuzzle({ layout, givens }).level).toBe(puzzle.level)
}

describe('generate', () => {
  it('gives the same puzzle for the same seed, size and level', () => {
    expect(generate(7, 5, 4, 'medium')).toEqual(generate(7, 5, 4, 'medium'))
    expect(generate(7, 5, 4, 'medium')).not.toEqual(generate(8, 5, 4, 'medium'))
  })

  it('uses the same random stream, so a larger attempt cap gives the same puzzle', () => {
    const hit = generate(3, 5, 4, 'easy', { maxAttempts: 2 })
    expect(generate(3, 5, 4, 'easy', { maxAttempts: 30 })).toEqual(hit)
  })

  it.each(TECTONIC_SIZES.map((size) => [size.rows, size.cols] as const))(
    'makes a unique, correctly graded puzzle at %i x %i for every level that the size allows',
    (rows, cols) => {
      const size = TECTONIC_SIZES.find((item) => item.rows === rows && item.cols === cols)!
      for (const level of size.levels) {
        for (let seed = 1; seed <= 6; seed++) {
          const puzzle = generate(seed, rows, cols, level)
          check(puzzle)
          expect(puzzle.requested).toBe(level)
        }
      }
    },
    60_000,
  )

  it('keeps the nearest lower level and reports it when Hard is missed at 5 x 4', () => {
    const puzzle = generate(11, 5, 4, 'hard')
    check(puzzle)
    expect(puzzle.requested).toBe('hard')
    expect(puzzle.level).toBe('medium')
  })

  it('reveals givens until the grade fits when every attempt is too hard', () => {
    const puzzle = generateAtLevel(1, 5, 4, 'easy', { maxAttempts: 1, carveLevel: 'expert' })
    const carved = generateAtLevel(1, 5, 4, 'easy', { maxAttempts: 1 })
    check(puzzle)
    expect(puzzle.givens.filter(Boolean).length).toBeGreaterThan(carved.givens.filter(Boolean).length)
    expect(puzzle.requested).toBe('easy')
    expect(puzzle.level).toBe('easy')
  })

  it('throws a RangeError for input that is not valid', () => {
    expect(() => generate(1, 5, 4, 'wild' as Level)).toThrow(RangeError)
    expect(() => generate(-1, 5, 4, 'easy')).toThrow(RangeError)
    expect(() => generate(1.5, 5, 4, 'easy')).toThrow(RangeError)
    expect(() => generate(1, 0, 4, 'easy')).toThrow(RangeError)
    expect(() => generate(1, 5, 4, 'easy', { maxRegionSize: 3 })).toThrow(RangeError)
    expect(() => generate(1, 5, 4, 'easy', { maxRegionSize: 10 })).toThrow(RangeError)
    expect(() => generate(1, 5, 4, 'easy', { maxRegionSize: 5.5 })).toThrow(RangeError)
  })

  it('refuses maxRegionSize 4 on a grid over 64 cells', () => {
    expect(() => generate(1, 13, 5, 'easy', { maxRegionSize: 4 })).toThrow(RangeError)
    expect(() => generate(1, 9, 8, 'easy', { maxRegionSize: 4 })).toThrow(RangeError)
    expect(generate(1, 8, 8, 'easy', { maxRegionSize: 4 }).maxRegionSize).toBe(4)
  })

  it('uses the requested maxRegionSize and reports it on the puzzle', () => {
    const four = generate(7, 5, 4, 'easy', { maxRegionSize: 4 })
    const six = generate(7, 5, 4, 'easy', { maxRegionSize: 6 })
    check(four)
    check(six)
    expect(four.maxRegionSize).toBe(4)
    expect(Math.max(...four.layout.regions.map((r) => r.length))).toBeLessThanOrEqual(4)
    expect(six.maxRegionSize).toBe(6)
    expect(six.layout).not.toEqual(four.layout)
    expect(generate(7, 5, 4, 'easy').maxRegionSize).toBe(5)
    expect(generate(7, 5, 4, 'easy', { maxRegionSize: 5 })).toEqual(generate(7, 5, 4, 'easy'))
  })

  it('defaults maxRegionSize to 5, or 6 when a side is over 12', () => {
    expect(defaultMaxRegionSize(5, 4)).toBe(5)
    expect(defaultMaxRegionSize(12, 12)).toBe(5)
    expect(defaultMaxRegionSize(13, 5)).toBe(6)
    expect(defaultMaxRegionSize(5, 13)).toBe(6)
    expect(TECTONIC_PRESET_MAX_REGION_SIZE).toBe(5)
  })
})

/** FNV-1a. It keeps the pinned puzzles short. */
const digest = (numbers: readonly number[]): string => {
  let hash = 0x811c9dc5
  for (const n of numbers) hash = Math.imul(hash ^ n, 0x01000193) >>> 0
  return hash.toString(16)
}

describe('reaching Hard and Expert by patches', () => {
  // One attempt has a fixed number of patches, so it can miss. At this size, seeds 2, 4 and 5 miss Hard in one attempt.
  it.each([
    ['hard', [1, 3]],
    ['expert', [1, 2, 3, 4, 5]],
  ] as const)(
    'hits %s at 16 x 16 with region size 6 in one attempt',
    (level, seeds) => {
      for (const seed of seeds) {
        const puzzle = generate(seed, 16, 16, level, { maxAttempts: 1, maxRegionSize: 6 })
        expect(puzzle.level).toBe(level)
        check(puzzle)
      }
    },
    120_000,
  )

  it('hits Hard in a later attempt when the patches of the first attempt miss it', () => {
    const size = { maxRegionSize: 6 }
    expect(generate(5, 16, 16, 'hard', { ...size, maxAttempts: 1 }).level).toBe('medium')
    const puzzle = generate(5, 16, 16, 'hard', size)
    expect(puzzle.level).toBe('hard')
    check(puzzle)
  }, 120_000)

  // The digests come from the generator without patches and without ranges. A change here means that a seed gives
  // another puzzle.
  it.each([
    [5, 4, 'easy', ['65d0ddec', '1f5e102f', '37474399']],
    [8, 7, 'easy', ['40b5d650', '6ffc313f', '9ea6fd66']],
    [11, 9, 'easy', ['26d1dd10', 'beed02be', 'ba7852d']],
    [16, 16, 'easy', ['aa5e3eea', '2204277b', 'f9ca5940']],
  ] as const)('leaves the %i x %i %s puzzles of seeds 1 to 3 as they were', (rows, cols, level, digests) => {
    const made = [1, 2, 3].map((seed) => {
      const { layout, givens } = generate(seed, rows, cols, level)
      return digest([...layout.regionOf, ...givens])
    })
    expect(made).toEqual(digests)
  })

  // One attempt is the first candidate. The range of hard steps can choose a later one, so it must not show here.
  it.each([
    [5, 4, [1], ['6d24edfa']],
    [8, 7, [1, 2, 3], ['fe5103f7', '9f390d8f', 'b25b39b7']],
    [11, 9, [1, 2, 3], ['6e7a92ed', '6214ac6f', '3c634652']],
    [16, 16, [1, 2, 3], ['147c08d8', 'b891c5b2', 'de2da9cd']],
  ] as const)('carves the first %i x %i medium candidate as before', (rows, cols, seeds, digests) => {
    const made = seeds.map((seed) => {
      const { layout, givens } = generate(seed, rows, cols, 'medium', { maxAttempts: 1 })
      return digest([...layout.regionOf, ...givens])
    })
    expect(made).toEqual(digests)
  })
})

const offered = (rows: number, cols: number) => LEVELS.filter((level) => isAllowedPair(rows, cols, level))

describe('the allowed pairs', () => {
  it('offers Easy and Medium at every size, and Expert at 8 x 7 and 11 x 9', () => {
    expect(offered(5, 4)).toEqual(['easy', 'medium'])
    expect(offered(8, 7)).toEqual(['easy', 'medium', 'expert'])
    expect(offered(11, 9)).toEqual(['easy', 'medium', 'expert'])
  })

  it('offers no Hard anywhere and nothing at an unknown size', () => {
    expect(TECTONIC_SIZES.some((size) => size.levels.includes('hard'))).toBe(false)
    expect(offered(7, 8)).toEqual([])
  })

  it('classifies preset games by rows, cols, real level and maximum region size', () => {
    expect(isPresetGame(5, 4, 'easy', 5)).toBe(true)
    expect(isPresetGame(5, 4, 'easy')).toBe(true)
    expect(isPresetGame(8, 7, 'expert', 5)).toBe(true)
    expect(isPresetGame(11, 9, 'medium', 5)).toBe(true)
    expect(isPresetGame(5, 4, 'easy', 6)).toBe(false)
    expect(isPresetGame(5, 4, 'easy', 4)).toBe(false)
    expect(isPresetGame(5, 4, 'expert', 5)).toBe(false)
    expect(isPresetGame(8, 7, 'hard', 5)).toBe(false)
    expect(isPresetGame(6, 5, 'easy', 5)).toBe(false)
  })
})

/** How far the hard steps of the puzzle are from the range of its level. */
const distance = (puzzle: ReturnType<typeof generate>): number => {
  const [low, high] = stepRange(puzzle.level, puzzle.maxRegionSize)!
  const steps = hardStepsPer100(puzzle)
  return Math.max(0, low - steps, steps - high)
}

describe('the range of hard steps', () => {
  it.each([
    [20, 10],
    [200, 10],
    [256, 7],
    [625, 3],
    [2500, 1],
  ])('takes for %i cells at most %i candidates of the requested level', (cells, limit) => {
    expect(candidateLimit(cells)).toBe(limit)
  })

  it.each(['medium', 'expert'] as const)('keeps the %s candidate that is closest to the range', (level) => {
    let closer = 0
    for (let seed = 1; seed <= 8; seed++) {
      const first = generate(seed, 8, 7, level, { maxAttempts: 1 })
      const chosen = generate(seed, 8, 7, level)
      check(chosen)
      expect(chosen.level).toBe(level)
      expect(generate(seed, 8, 7, level)).toEqual(chosen)
      if (first.level !== level) continue
      expect(distance(chosen)).toBeLessThanOrEqual(distance(first))
      if (distance(chosen) < distance(first)) closer++
    }
    expect(closer).toBeGreaterThan(0)
  })

  // In these two searches the closest candidate is neither the first nor the last one.
  it.each([
    ['hard', 26, 7, 6],
    ['hard', 36, 9, 7],
  ] as const)(
    'keeps the closest of all %s candidates at seed %i, %i cells a side',
    (level, seed, side, maxRegionSize) => {
      vi.mocked(hardStepsPer100).mockClear()
      const chosen = generate(seed, side, side, level, { maxRegionSize })
      // Every candidate of the requested level is counted once, so the spy sees each of them.
      const counts = vi.mocked(hardStepsPer100).mock.results.map((result) => result.value as number)
      const [low, high] = stepRange(level, maxRegionSize)!
      const distances = counts.map((steps) => Math.max(0, low - steps, steps - high))
      const best = Math.min(...distances)
      expect(chosen.level).toBe(level)
      expect(distances.length).toBeGreaterThan(2)
      expect(distances.length).toBeLessThanOrEqual(candidateLimit(side * side))
      expect(distances[0]).toBeGreaterThan(best)
      expect(distances.at(-1)).toBeGreaterThan(best)
      expect(distance(chosen)).toBe(best)
    },
  )
})
