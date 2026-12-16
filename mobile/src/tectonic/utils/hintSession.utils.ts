import {
  placeTectonic,
  selectTectonic,
  tectonicValueAt,
  planTectonicHint,
  tectonicRungsOf,
  type TectonicCellDigit,
  type TectonicHintPlan,
  type TectonicHintRung,
  type TectonicSession,
} from '@sudoku/core'

/** The hint that the player reads on the hint card (ADR-032). step: the index of the step that shows. */
export type OpenHint = {
  plan: TectonicHintPlan
  step: number
  rung: TectonicHintRung
}

/**
 * The buttons of the hint card. hintMore: the next rung. hintAnswer: the answer rung of the last step.
 * hintNext: the next step. hintFill: "Fill it". hintErase: "Erase it".
 */
export type HintCardAction = 'hintMore' | 'hintAnswer' | 'hintNext' | 'hintFill' | 'hintClose' | 'hintErase'

/**
 * The part of a Session that the hint transitions read and write. shownAnswers holds the answers that this game
 * session showed, so each one counts once (ADR-032 point 7). The saved game keeps neither them nor the open hint.
 */
export type HintState = {
  game: TectonicSession
  notesMode: boolean
  paused: boolean
  shownAnswers: readonly TectonicCellDigit[]
  hint: OpenHint | null
}

export function withHint<S extends HintState>(session: S, hint: OpenHint | null): S {
  return hint === session.hint ? session : { ...session, hint }
}

const same = (a: TectonicCellDigit, b: TectonicCellDigit): boolean => a.cell === b.cell && a.digit === b.digit

/**
 * Counts the answer once in this game session (ADR-032 point 7, TF-77). A game with a hint used never counts for a
 * best time: the history reads hintsUsed.
 */
function revealed<S extends HintState>(session: S, answer: TectonicCellDigit): S {
  if (session.game.status !== 'playing' || session.shownAnswers.some((shown) => same(shown, answer))) return session
  return {
    ...session,
    game: { ...session.game, hintsUsed: session.game.hintsUsed + 1 },
    shownAnswers: [...session.shownAnswers, answer],
  }
}

function lastStep(plan: TectonicHintPlan): number {
  return plan.kind === 'steps' ? plan.steps.length - 1 : 0
}

/** The answer shows on the answer rung of the last step, and on the one card of a fallback plan. A mistake plan shows no answer. */
function showsAnswer(hint: OpenHint): boolean {
  if (hint.plan.kind === 'mistake') return false
  return hint.rung === 4 && hint.step === lastStep(hint.plan)
}

/** Opens a card at a rung and counts the answer when the card shows it. */
function show<S extends HintState>(session: S, hint: OpenHint): S {
  const next = withHint(session, hint)
  return hint.plan.kind !== 'mistake' && showsAnswer(hint) ? revealed(next, hint.plan.answer) : next
}

/** The first rung of a step. Trial and error has the answer rung only. */
function firstRung(plan: TectonicHintPlan, step: number): TectonicHintRung {
  return tectonicRungsOf(plan, step)[0]!
}

/** The Hint tool: plans a new hint, or ends the open one. */
export function hintTool<S extends HintState>(session: S): S {
  if (session.hint !== null) return withHint(session, null)
  if (session.game.status !== 'playing') return session
  const plan = planTectonicHint(session.game)
  if (plan === null) return session
  return show(session, { plan, step: 0, rung: firstRung(plan, 0) })
}

/** A button of the hint card that only changes the hint: more, answer, next and close. */
export function hintCard<S extends HintState>(session: S, type: Exclude<HintCardAction, 'hintFill' | 'hintErase'>): S {
  const hint = session.hint
  if (hint === null) return session
  const { plan, step: index, rung } = hint
  const steps = plan.kind === 'steps'
  switch (type) {
    case 'hintMore': {
      const next = (rung + 1) as TectonicHintRung
      return steps && rung < 4 && tectonicRungsOf(plan, index).includes(next)
        ? show(session, { ...hint, rung: next })
        : session
    }
    case 'hintAnswer':
      return steps ? show(session, { ...hint, step: lastStep(plan), rung: 4 }) : session
    case 'hintNext':
      return steps && rung === 4 && index < lastStep(plan)
        ? show(session, { ...hint, step: index + 1, rung: firstRung(plan, index + 1) })
        : session
    case 'hintClose':
      return withHint(session, null)
  }
}

/** The plan that "Fill it" fills, or null when the card offers no Fill it. It needs the answer on the card. */
export function fillablePlan(hint: OpenHint | null): Exclude<TectonicHintPlan, { kind: 'mistake' }> | null {
  if (hint === null || hint.plan.kind === 'mistake') return null
  return showsAnswer(hint) ? hint.plan : null
}

/**
 * "Fill it": counts the hint, places the answer and selects its cell. It does nothing for a stale plan whose cell is
 * filled or whose digit is not the solution. A hint is never a mistake.
 */
export function hintFill<S extends HintState>(session: S): S {
  const plan = fillablePlan(session.hint)
  if (plan === null || session.game.status !== 'playing') return session
  const { cell, digit } = plan.answer
  if (tectonicValueAt(session.game, cell) !== 0 || session.game.solution[cell] !== digit) return session
  const counted = revealed(session, plan.answer)
  const placed = placeTectonic(selectTectonic(counted.game, cell), digit)
  return { ...counted, game: { ...counted.game, ...placed }, hint: null }
}

/** "Erase it": empties the wrong cell of a mistake plan. */
export function hintErase<S extends HintState>(
  session: S,
  erase: (game: TectonicSession, cell: number) => TectonicSession,
): S {
  const plan = session.hint?.plan
  if (plan === undefined || plan.kind !== 'mistake') return session
  return { ...session, game: erase(session.game, plan.cell), hint: null }
}

/**
 * The open hint after an action (ADR-032 point 14). An entry, an erase, an undo, a pause and the end of the game end
 * the hint. A notes edit and a selection keep it.
 */
export function hintAfter(before: HintState, after: HintState, action: { type: string }): OpenHint | null {
  const hint = after.hint
  if (hint === null || after.game.status !== 'playing' || after.paused) return null
  const boardMove = (action.type === 'digit' && !before.notesMode) || action.type === 'erase' || action.type === 'undo'
  return boardMove && after.game !== before.game ? null : hint
}
