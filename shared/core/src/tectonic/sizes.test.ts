import { describe, expect, it } from 'vitest'
import { LEVELS } from '../common/level'
import {
  defaultMaxRegionSize,
  isAllowedPair,
  isPresetGame,
  MIN_MAX_REGION_SIZE,
  smallestMaxRegionSize,
  TECTONIC_PRESET_MAX_REGION_SIZE,
} from './sizes'

const offered = (rows: number, cols: number) => LEVELS.filter((level) => isAllowedPair(rows, cols, level))

describe('the maximum region size', () => {
  it('defaults to 5, or 6 when a side is over 12', () => {
    expect(defaultMaxRegionSize(5, 4)).toBe(5)
    expect(defaultMaxRegionSize(12, 12)).toBe(5)
    expect(defaultMaxRegionSize(13, 5)).toBe(6)
    expect(defaultMaxRegionSize(5, 13)).toBe(6)
    expect(TECTONIC_PRESET_MAX_REGION_SIZE).toBe(5)
  })

  it('starts at 4, and at 5 over 64 cells', () => {
    expect(MIN_MAX_REGION_SIZE).toBe(4)
    expect(smallestMaxRegionSize(8, 8)).toBe(4)
    expect(smallestMaxRegionSize(13, 5)).toBe(5)
  })
})

describe('the allowed pairs', () => {
  it('offers Easy and Medium at every size, and Hard and Expert at 8 x 7 and 11 x 9', () => {
    expect(offered(5, 4)).toEqual(['easy', 'medium'])
    expect(offered(8, 7)).toEqual(['easy', 'medium', 'hard', 'expert'])
    expect(offered(11, 9)).toEqual(['easy', 'medium', 'hard', 'expert'])
  })

  it('offers no Hard at 5 x 4 and nothing at an unknown size', () => {
    expect(isAllowedPair(5, 4, 'hard')).toBe(false)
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
    expect(isPresetGame(8, 7, 'hard', 5)).toBe(true)
    expect(isPresetGame(5, 4, 'hard', 5)).toBe(false)
    expect(isPresetGame(6, 5, 'easy', 5)).toBe(false)
  })
})
