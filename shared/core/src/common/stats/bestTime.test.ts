import { describe, expect, it } from 'vitest'
import { bestTimeKey, countsForBestTime } from './bestTime'

describe('countsForBestTime', () => {
  it('counts a won generated game without hints', () => {
    expect(countsForBestTime({ result: 'won', source: 'generated', hintsUsed: 0 })).toBe(true)
  })

  it.each([
    ['a lost game', { result: 'lost', source: 'generated', hintsUsed: 0 }],
    ['an abandoned game', { result: 'abandoned', source: 'generated', hintsUsed: 0 }],
    ['a scanned game', { result: 'won', source: 'scanned', hintsUsed: 0 }],
    ['a game with a hint', { result: 'won', source: 'generated', hintsUsed: 1 }],
  ] as const)('does not count %s', (_name, game) => {
    expect(countsForBestTime(game)).toBe(false)
  })
})

describe('bestTimeKey', () => {
  it('differs by game, level and size', () => {
    const base = { game: 'tectonic', level: 'easy', rows: 8, cols: 7 } as const
    const keys = [
      bestTimeKey(base),
      bestTimeKey({ ...base, game: 'sudoku' }),
      bestTimeKey({ ...base, level: 'hard' }),
      bestTimeKey({ ...base, rows: 5 }),
      bestTimeKey({ ...base, cols: 4 }),
    ]
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('is equal for the same game, level and size', () => {
    const key = { game: 'sudoku', level: 'easy', rows: 9, cols: 9 } as const
    expect(bestTimeKey(key)).toBe(bestTimeKey({ ...key }))
  })
})
