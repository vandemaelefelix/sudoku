import { rightMove, sampleSession, wrongMove } from '@/tectonic/sample.testkit'
import { CLOCK_INTERVAL_MS } from '@/tectonic/constants/game.constants'
import { createGameSession } from './gameSession.utils'

const start = sampleSession()
const right = rightMove(start)
const wrong = wrongMove(start)

beforeEach(() => jest.useFakeTimers({ now: 0 }))
afterEach(() => jest.useRealTimers())

it('counts the time while it is attached and stops when it detaches', () => {
  const session = createGameSession(start)
  const detach = session.attach(null)
  jest.advanceTimersByTime(3 * CLOCK_INTERVAL_MS)
  expect(session.getSnapshot().game.playedMs).toBe(3000)
  detach()
  jest.advanceTimersByTime(5 * CLOCK_INTERVAL_MS)
  expect(session.getSnapshot().game.playedMs).toBe(3000)
})

it('saves after each move that changes the board, not after a selection or a tick', () => {
  const save = jest.fn()
  const session = createGameSession(start)
  session.attach(save)
  session.actions.select(right.cell)
  jest.advanceTimersByTime(CLOCK_INTERVAL_MS)
  expect(save).not.toHaveBeenCalled()
  session.actions.digit(right.digit)
  expect(save).toHaveBeenCalledTimes(1)
  expect(save.mock.calls[0]![0].entries[right.cell]).toBe(right.digit)
})

it('stops the clock on pause and starts it again on resume', () => {
  const session = createGameSession(start)
  session.attach(null)
  jest.advanceTimersByTime(2 * CLOCK_INTERVAL_MS)
  session.actions.pause()
  jest.advanceTimersByTime(10 * CLOCK_INTERVAL_MS)
  expect(session.getSnapshot().game.playedMs).toBe(2000)
  session.actions.resume()
  jest.advanceTimersByTime(CLOCK_INTERVAL_MS)
  expect(session.getSnapshot().game.playedMs).toBe(3000)
})

it('pauses and saves the time when the app goes to the background', () => {
  const save = jest.fn()
  const session = createGameSession(start)
  session.attach(save)
  jest.advanceTimersByTime(2 * CLOCK_INTERVAL_MS)
  session.background()
  expect(session.getSnapshot().paused).toBe(true)
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ playedMs: 2000 }))
})

it('saves the last state when it detaches', () => {
  const save = jest.fn()
  const session = createGameSession(start)
  const detach = session.attach(save)
  session.actions.select(right.cell)
  detach()
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ selected: right.cell }))
})

it('saves a lost game at once', () => {
  const save = jest.fn()
  const session = createGameSession({ ...start, mistakes: 2 })
  session.attach(save)
  session.actions.select(wrong.cell)
  session.actions.digit(wrong.digit)
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'lost' }))
})

it('saves a note, and does not save a switch of the notes mode', () => {
  const save = jest.fn()
  const session = createGameSession(start)
  session.attach(save)
  session.actions.select(right.cell)
  session.actions.toggleNotesMode()
  expect(save).not.toHaveBeenCalled()
  session.actions.digit(1)
  expect(save).toHaveBeenCalledTimes(1)
  expect(save.mock.calls[0]![0].notes[right.cell]).toEqual([1])
})

it('counts a hint when the answer shows, saves it, and counts the same answer once (TF-77)', () => {
  const save = jest.fn()
  const session = createGameSession(start)
  session.attach(save)
  session.actions.hint()
  expect(session.getSnapshot().game.hintsUsed).toBe(0)
  session.actions.hintCard('hintAnswer')
  expect(session.getSnapshot().game.hintsUsed).toBe(1)
  expect(save).toHaveBeenCalledTimes(1)
  expect(save.mock.calls[0]![0].hintsUsed).toBe(1)
  session.actions.hintCard('hintClose')
  session.actions.hint()
  session.actions.hintCard('hintAnswer')
  expect(session.getSnapshot().game.hintsUsed).toBe(1)
})

it('counts the same answer again after a resume, because the shown answers are not saved (as in Sudoku)', () => {
  const first = createGameSession(start)
  first.attach(null)
  first.actions.hint()
  first.actions.hintCard('hintAnswer')
  const resumed = createGameSession(first.getSnapshot().game)
  resumed.attach(null)
  resumed.actions.hint()
  resumed.actions.hintCard('hintAnswer')
  expect(resumed.getSnapshot().game.hintsUsed).toBe(2)
})
