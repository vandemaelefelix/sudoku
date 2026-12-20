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

describe('notes (TF-19, TF-20)', () => {
  const empty = session.givens.findIndex((given) => given === 0)
  const size = session.layout.regions[session.layout.regionOf[empty]!]!.length
  const inNotes = (...actions: SessionAction[]) =>
    run(startSession(session), select(empty), { type: 'toggleNotesMode' }, ...actions)

  it('starts with no notes and the notes mode off (TF-20)', () => {
    const start = startSession(session)
    expect(start.notesMode).toBe(false)
    expect(start.game.notes.every((notes) => notes.length === 0)).toBe(true)
  })

  it('toggles a note instead of placing a digit while the notes mode is on', () => {
    const noted = inNotes({ type: 'digit', digit: 1 })
    expect(noted.game.notes[empty]).toEqual([1])
    expect(noted.game.entries[empty]).toBe(0)
    expect(run(noted, { type: 'digit', digit: 1 }).game.notes[empty]).toEqual([])
  })

  it('accepts the notes 1 to the region size only', () => {
    const noted = inNotes({ type: 'digit', digit: size + 1 })
    expect(noted.game.notes[empty]).toEqual([])
    expect(noted.game.undoSteps).toHaveLength(0)
  })

  it('undoes a note change', () => {
    const noted = inNotes({ type: 'digit', digit: 1 })
    expect(canUndo(noted.game)).toBe(true)
    expect(run(noted, { type: 'undo' }).game.notes[empty]).toEqual([])
  })

  it('keeps the notes mode across a selection and turns it off again', () => {
    const noted = inNotes(select(empty + 1))
    expect(noted.notesMode).toBe(true)
    expect(run(noted, { type: 'toggleNotesMode' }).notesMode).toBe(false)
  })

  it('does not change the notes mode while paused or when the game is over', () => {
    const paused = run(startSession(session), { type: 'pause' })
    expect(run(paused, { type: 'toggleNotesMode' })).toBe(paused)
    const lost = startSession({ ...session, status: 'lost' })
    expect(run(lost, { type: 'toggleNotesMode' })).toBe(lost)
  })

  it('removes a placed digit from the notes of the touching cells and the region', () => {
    const peer = session.layout.regions[session.layout.regionOf[empty]!]!.find(
      (cell) => cell !== empty && session.givens[cell] === 0,
    )!
    const noted = run(
      startSession(session),
      select(peer),
      { type: 'toggleNotesMode' },
      { type: 'digit', digit: session.solution[empty]! },
      { type: 'toggleNotesMode' },
      select(empty),
      { type: 'digit', digit: session.solution[empty]! },
    )
    expect(noted.game.notes[peer]).toEqual([])
  })
})

describe('move haptics', () => {
  it('records move kinds for digit entry, note, undo and mistake', () => {
    const empty = session.givens.findIndex((d) => d === 0)
    const rightDigit = session.solution[empty]!
    const wrongDigit = rightDigit === 1 ? 2 : 1
    const placed = run(startSession(session), select(empty), { type: 'digit', digit: rightDigit })
    expect(placed.move).toMatchObject({ kind: 'number', mistake: false })

    const undone = run(placed, { type: 'undo' })
    expect(undone.move).toMatchObject({ kind: 'undo', mistake: false })

    const noted = run(undone, { type: 'toggleNotesMode' }, { type: 'digit', digit: rightDigit })
    expect(noted.move).toMatchObject({ kind: 'note', mistake: false })

    const mistaken = run(startSession(session), select(empty), { type: 'digit', digit: wrongDigit })
    expect(mistaken.move).toMatchObject({ kind: 'number', mistake: true })
    expect(mistaken.mark).toMatchObject({ cell: empty, kind: 'mistake' })

    const erased = run(mistaken, { type: 'erase' })
    expect(erased.mark).toBeNull()

    const fixed = run(erased, { type: 'digit', digit: rightDigit })
    expect(fixed.mark).toBeNull()

    const undone2 = run(fixed, { type: 'undo' })
    expect(undone2.mark).toMatchObject({ cell: empty, kind: 'undo' })
  })

  it('triggers a full-grid pulse when the final digit wins the game', () => {
    const empties = session.givens.flatMap((v, i) => (v === 0 ? [i] : []))
    let current = startSession(session)
    for (const cell of empties.slice(0, -1)) {
      current = run(current, select(cell), { type: 'digit', digit: session.solution[cell]! })
    }
    const last = empties.at(-1)!
    const won = run(current, select(last), { type: 'digit', digit: session.solution[last]! })
    expect(won.game.status).toBe('won')
    expect(won.pulseTrigger?.origin).toBe(last)
    expect(won.pulseTrigger?.cells).toHaveLength(session.solution.length)
  })
})
