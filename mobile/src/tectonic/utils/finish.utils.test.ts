import { finishResult } from './finish.utils'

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
