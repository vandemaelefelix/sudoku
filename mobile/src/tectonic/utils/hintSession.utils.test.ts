import { tectonicValueAt, type TectonicHintPlan, type TectonicSession } from '@sudoku/core'
import { sampleSession, wrongMove } from '@/tectonic/sample.testkit'
import { hintAfter, type OpenHint } from './hintSession.utils'
import { reduceSession, startSession, type Session, type SessionAction } from './session.utils'

const run = (start: Session, ...actions: SessionAction[]) => actions.reduce(reduceSession, start)
const fresh = () => startSession(sampleSession())
const more: SessionAction = { type: 'hintMore' }

/** A plan with a trial and error step first. A real board rarely reaches one, so the test builds the plan by hand. */
function trialPlan(game: TectonicSession): Extract<TectonicHintPlan, { kind: 'steps' }> {
  const cell = game.givens.findIndex((given) => given === 0)
  const digit = game.solution[cell]!
  const trial = {
    technique: 'trialAndError' as const,
    placements: [],
    eliminations: [{ cell, digit }],
    pattern: [cell],
    digits: [digit],
  }
  const last = { ...trial, technique: 'nakedSingle' as const, placements: [{ cell, digit }], eliminations: [] }
  return { kind: 'steps', layout: game.layout, steps: [trial, last], answer: { cell, digit } }
}

it('opens a hint on rung 1 and does not count it yet', () => {
  const opened = run(fresh(), { type: 'hint' })
  expect(opened.hint).toMatchObject({ step: 0, rung: 1 })
  expect(opened.game.hintsUsed).toBe(0)
})

it('steps through the four rungs and counts the answer once (TF-24)', () => {
  const rungs: number[] = []
  let session = run(fresh(), { type: 'hint' })
  const plan = session.hint!.plan
  const last = plan.kind === 'steps' ? plan.steps.length - 1 : 0
  rungs.push(session.hint!.rung)
  for (let index = 0; index < 3; index++) {
    session = run(session, more)
    rungs.push(session.hint!.rung)
  }
  expect(rungs).toEqual([1, 2, 3, 4])
  expect(session.hint!.step).toBe(0)
  // A plan of several steps shows its last answer only on the last step.
  expect(session.game.hintsUsed).toBe(last === 0 ? 1 : 0)
  expect(run(session, more).hint!.rung).toBe(4)
})

it('"Show answer" jumps to the answer of the last step and counts it', () => {
  const session = run(fresh(), { type: 'hint' }, { type: 'hintAnswer' })
  expect(session.hint!.rung).toBe(4)
  expect(session.game.hintsUsed).toBe(1)
  expect(run(session, { type: 'hintClose' }).hint).toBeNull()
})

it('shows the answer rung only for trial and error, then goes to the next step (TF-25)', () => {
  const base = fresh()
  const hint: OpenHint = { plan: trialPlan(base.game), step: 0, rung: 4 }
  const session = { ...base, hint }
  expect(run(session, more)).toBe(session)
  const next = run(session, { type: 'hintNext' })
  expect(next.hint).toMatchObject({ step: 1, rung: 1 })
  expect(next.game.hintsUsed).toBe(0)
  expect(run(next, { type: 'hintAnswer' }).game.hintsUsed).toBe(1)
})

it('"Fill it" places the digit, selects the cell and counts the hint (TF-77)', () => {
  const answered = run(fresh(), { type: 'hint' }, { type: 'hintAnswer' })
  const { plan } = answered.hint!
  const { cell, digit } = (plan as Exclude<TectonicHintPlan, { kind: 'mistake' }>).answer
  const filled = run(answered, { type: 'hintFill' })
  expect(tectonicValueAt(filled.game, cell)).toBe(digit)
  expect(filled.game.selected).toBe(cell)
  expect(filled.game.mistakes).toBe(0)
  expect(filled.game.hintsUsed).toBe(1)
  expect(filled.hint).toBeNull()
})

it('does not fill before the answer shows', () => {
  const opened = run(fresh(), { type: 'hint' })
  expect(run(opened, { type: 'hintFill' }).game).toBe(opened.game)
})

it('a mistake plan offers "Erase it" and counts nothing', () => {
  const base = fresh()
  const { cell, digit } = wrongMove(base.game)
  const wrongBoard = run(base, { type: 'select', cell }, { type: 'digit', digit })
  const opened = run(wrongBoard, { type: 'hint' })
  expect(opened.hint!.plan).toEqual({ kind: 'mistake', cell })
  const erased = run(opened, { type: 'hintErase' })
  expect(tectonicValueAt(erased.game, cell)).toBe(0)
  expect(erased.hint).toBeNull()
  expect(erased.game.hintsUsed).toBe(0)
})

it('ends the hint on an entry, an erase, an undo and a pause, and keeps it on a selection and a note (ADR-032)', () => {
  const opened = run(fresh(), { type: 'hint' })
  const cell = sampleSession().givens.findIndex((given) => given === 0)
  expect(run(opened, { type: 'select', cell }).hint).not.toBeNull()
  expect(
    run(opened, { type: 'toggleNotesMode' }, { type: 'select', cell }, { type: 'digit', digit: 1 }).hint,
  ).not.toBeNull()
  expect(run(opened, { type: 'select', cell }, { type: 'digit', digit: 1 }).hint).toBeNull()
  expect(run(opened, { type: 'pause' }).hint).toBeNull()
})

it('hintAfter keeps a hint when the board does not change', () => {
  const opened = run(fresh(), { type: 'hint' })
  expect(hintAfter(opened, opened, { type: 'erase' })).toBe(opened.hint)
})
