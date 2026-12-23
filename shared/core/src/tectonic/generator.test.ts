import { describe, expect, it } from 'vitest'
import { LEVELS, type Level } from '../common/level'
import { generate, generateAtLevel } from './generator'
import { gradePuzzle } from './grade'
import { isComplete } from './rules'
import {
  defaultMaxRegionSize,
  isAllowedPair,
  isPresetGame,
  TECTONIC_PRESET_MAX_REGION_SIZE,
  TECTONIC_SIZES,
} from './sizes'
import { solve } from './solver'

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
    const puzzle = generate(1, 5, 4, 'hard')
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
