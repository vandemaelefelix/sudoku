import { createAppIntl } from '@/i18n/utils/intl.utils'
import { sampleSession } from '@/tectonic/sample.testkit'
import { finishResult, finishView } from './finish.utils'

const generated = { source: 'generated', bestBeforeMs: 60_000 } as const

it('is a new best when the time beats the best of the level and size', () => {
  expect(finishResult({ hintsUsed: 0 }, 50_000, generated)).toEqual({ newBest: true, bestMs: 50_000 })
})

it('is a new best when the level and size have no best time yet', () => {
  expect(finishResult({ hintsUsed: 0 }, 50_000, { source: 'generated', bestBeforeMs: null }).newBest).toBe(true)
})

it('keeps the earlier best when the time is slower or equal', () => {
  expect(finishResult({ hintsUsed: 0 }, 60_000, generated)).toEqual({ newBest: false, bestMs: 60_000 })
})

it('is never a new best with a hint (TF-77)', () => {
  expect(finishResult({ hintsUsed: 1 }, 10_000, generated)).toEqual({ newBest: false, bestMs: 60_000 })
})

it('is never a new best for a scanned game (TF-53)', () => {
  expect(finishResult({ hintsUsed: 0 }, 10_000, { source: 'scanned', bestBeforeMs: null })).toEqual({
    newBest: false,
    bestMs: null,
  })
})

it('is never a new best for a custom game (ADR-036)', () => {
  expect(finishResult({ hintsUsed: 0 }, 10_000, { source: 'generated', bestBeforeMs: null, isPreset: false })).toEqual({
    newBest: false,
    bestMs: null,
  })
})

describe('finishView', () => {
  const intl = createAppIntl('en')
  const board = sampleSession()
  const when = new Date('2026-10-12T12:00:00Z')

  it('formats a generated puzzle with seed and streak', () => {
    const view = finishView(
      intl,
      board,
      45_000,
      { level: 'medium', source: 'generated', seed: 12345, bestBeforeMs: 60_000, streak: 4 },
      when,
    )
    expect(view.title).toBe('Solved · Medium')
    expect(view.newBest).toBe(true)
    expect(view.source).toBe('Puzzle 12 345')
    expect(view.fromPaper).toBe(false)
    expect(view.label).toContain('4 days streak')
  })

  it('formats a generated puzzle without seed and a scanned puzzle', () => {
    const noSeed = finishView(
      intl,
      board,
      45_000,
      { level: 'easy', source: 'generated', seed: null, bestBeforeMs: null, streak: null },
      when,
    )
    expect(noSeed.source).toBe('Generated puzzle')
    expect(noSeed.best).toBe('00:45')

    const scanned = finishView(
      intl,
      board,
      45_000,
      { level: 'hard', source: 'scanned', seed: null, bestBeforeMs: null, streak: 1 },
      when,
    )
    expect(scanned.source).toBe('Scanned from paper')
    expect(scanned.fromPaper).toBe(true)
    expect(scanned.best).toBe('–')
  })
})
