import { describe, expect, it } from 'vitest'
import { fallbackRank, LEVELS, type Level } from '../common/level'
import { generate, generateAtLevel } from './generator'
import { gradePuzzle } from './grade'
import { isComplete } from './rules'
import { isAllowedPair, TECTONIC_SIZES } from './sizes'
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
        const puzzle = generate(11, rows, cols, level)
        check(puzzle)
        expect(puzzle.level).toBe(level)
        expect(puzzle.requested).toBe(level)
      }
    },
    60_000,
  )

  it('reports the real level when the request is too easy to hit (Hard at 5 x 4)', () => {
    const puzzle = generate(1, 5, 4, 'hard', { maxAttempts: 3 })
    check(puzzle)
    expect(puzzle.requested).toBe('hard')
    expect(LEVELS.indexOf(puzzle.level)).toBeLessThan(LEVELS.indexOf('hard'))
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
  })
})

describe('the fallback ranking is shared with Sudoku', () => {
  it('ranks a level below the wanted one before a level above it, at the same distance', () => {
    expect(fallbackRank('medium', 'hard')).toBeLessThan(fallbackRank('expert', 'hard'))
    expect(fallbackRank('hard', 'hard')).toBe(0)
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
})
