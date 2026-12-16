import { MAX_MISTAKES } from '@sudoku/core'
import { rightMove, sampleSession, wrongMove } from '@/tectonic/sample.testkit'
import { canErase, canUndo, reduceSession, startSession, type Session, type SessionAction } from './session.utils'

const session = sampleSession()
const wrong = wrongMove(session)
const right = rightMove(session)

const run = (start: Session, ...actions: SessionAction[]) => actions.reduce(reduceSession, start)
const select = (cell: number): SessionAction => ({ type: 'select', cell })

it('counts a wrong digit as a mistake and a right digit as none (TF-12)', () => {
  const miss = run(startSession(session), select(wrong.cell), { type: 'digit', digit: wrong.digit })
  expect(miss.game.mistakes).toBe(1)
  const hit = run(startSession(session), select(right.cell), { type: 'digit', digit: right.digit })
  expect(hit.game.mistakes).toBe(0)
  expect(hit.game.entries[right.cell]).toBe(right.digit)
})

it('loses the game at the mistake limit (TF-14)', () => {
  // The same wrong digit twice in one cell empties the cell, so each mistake goes in its own cell.
  const empties = session.givens.flatMap((given, cell) => (given === 0 ? [cell] : [])).slice(0, MAX_MISTAKES)
  const misses = empties.flatMap((cell): SessionAction[] => [
    select(cell),
    { type: 'digit', digit: session.solution[cell] === 1 ? 2 : 1 },
  ])
  const lost = run(startSession(session), ...misses)
  expect(lost.game.mistakes).toBe(MAX_MISTAKES)
  expect(lost.game.status).toBe('lost')
})

it('undoes and erases a move', () => {
  const placed = run(startSession(session), select(right.cell), { type: 'digit', digit: right.digit })
  expect(canUndo(placed.game)).toBe(true)
  expect(canErase(placed.game)).toBe(true)
  expect(run(placed, { type: 'undo' }).game.entries[right.cell]).toBe(0)
  expect(run(placed, { type: 'erase' }).game.entries[right.cell]).toBe(0)
  expect(canUndo(session)).toBe(false)
})

it('keeps the board object on a clock tick, and counts the time', () => {
  const start = startSession(session)
  const ticked = reduceSession(start, { type: 'tick', elapsedMs: 1000 })
  expect(ticked.board).toBe(start.board)
  expect(ticked.game.playedMs).toBe(1000)
})

it('ignores moves, selections and ticks while paused, until resume (TF-13)', () => {
  const paused = run(startSession(session), { type: 'pause' })
  expect(paused.paused).toBe(true)
  expect(
    run(paused, select(right.cell), { type: 'digit', digit: right.digit }, { type: 'tick', elapsedMs: 1000 }),
  ).toBe(paused)
  const resumed = run(paused, { type: 'resume' }, { type: 'tick', elapsedMs: 1000 })
  expect(resumed.paused).toBe(false)
  expect(resumed.game.playedMs).toBe(1000)
})

it('does not pause a game that is over, and stops the clock', () => {
  const lost = { ...session, status: 'lost' as const }
  expect(run(startSession(lost), { type: 'pause' }).paused).toBe(false)
  expect(run(startSession(lost), { type: 'tick', elapsedMs: 1000 }).game.playedMs).toBe(0)
})
