import { GRID_CELLS } from '../grid'
import { peersOf } from '../units'
import { completeDigits, completedBetween, DIGITS, isSolved, NOTHING_COMPLETED, valueAt } from './completion'
import { MAX_MISTAKES, UNDO_LIMIT } from '../../common/constants'
import type { HintPlan } from '../hint/types'
import type { CellDigit } from '../technique/types'
import type { Digit, Game, MoveResult, UndoStep } from './types'

/** For an action that completes nothing. With the same game object, the action changed nothing. */
const noCompletion = (game: Game): MoveResult => ({ game, completed: NOTHING_COMPLETED })

function replaceAt<T>(items: readonly T[], index: number, value: T): T[] {
  const copy = [...items]
  copy[index] = value
  return copy
}

/** The selected cell when the player may change it, else null. */
function editableCell(game: Game): number | null {
  const cell = game.selected
  if (game.status !== 'playing' || cell === null || game.givens[cell] !== 0) return null
  return cell
}

function withUndoStep(game: Game): readonly UndoStep[] {
  return [...game.undoSteps, { entries: game.entries, notes: game.notes }].slice(-UNDO_LIMIT)
}

/** Puts `digit` in `cell`, empties its notes and removes `digit` from the notes of its peers. */
function withNumber(game: Game, cell: number, digit: Digit): Pick<Game, 'entries' | 'notes'> {
  const peers = new Set(peersOf(cell))
  return {
    entries: replaceAt(game.entries, cell, digit),
    notes: game.notes.map((cellNotes, other) => {
      if (other === cell) return []
      return peers.has(other) ? cellNotes.filter((note) => note !== digit) : cellNotes
    }),
  }
}

/** Wins the game when the grid is solved, and reports what `after` completed. */
function settle(before: Game, after: Game): MoveResult {
  const game: Game = isSolved(after) ? { ...after, status: 'won' } : after
  return { game, completed: completedBetween(before, game) }
}

export function select(game: Game, cell: number | null): Game {
  if (cell !== null && (!Number.isInteger(cell) || cell < 0 || cell >= GRID_CELLS)) {
    throw new RangeError(`Cell ${cell} is outside the grid`)
  }
  if (game.status !== 'playing' || game.selected === cell) return game
  return { ...game, selected: cell }
}

export function place(game: Game, digit: Digit): MoveResult {
  const cell = editableCell(game)
  if (cell === null) return noCompletion(game)
  const complete = completeDigits(game).includes(digit)
  // A wrong entry of a complete number must stay clearable with its own key.
  if (game.entries[cell] === digit && !(complete && digit === game.solution[cell])) {
    return noCompletion({
      ...game,
      entries: replaceAt(game.entries, cell, 0),
      undoSteps: withUndoStep(game),
    })
  }
  if (complete) return noCompletion(game)
  const next: Game = { ...game, ...withNumber(game, cell, digit), undoSteps: withUndoStep(game) }
  if (digit !== game.solution[cell]) {
    const mistakes = game.mistakes + 1
    return noCompletion({
      ...next,
      mistakes,
      status: mistakes >= MAX_MISTAKES ? 'lost' : 'playing',
    })
  }
  return settle(game, next)
}

export function toggleNote(game: Game, digit: Digit): MoveResult {
  const cell = editableCell(game)
  if (cell === null || game.entries[cell] !== 0) return noCompletion(game)
  const current = game.notes[cell] ?? []
  const cellNotes = current.includes(digit)
    ? current.filter((note) => note !== digit)
    : DIGITS.filter((note) => note === digit || current.includes(note))
  return noCompletion({
    ...game,
    notes: replaceAt(game.notes, cell, cellNotes),
    undoSteps: withUndoStep(game),
  })
}

export function erase(game: Game): MoveResult {
  const cell = editableCell(game)
  if (cell === null || (game.entries[cell] === 0 && (game.notes[cell] ?? []).length === 0)) {
    return noCompletion(game)
  }
  return noCompletion({
    ...game,
    entries: replaceAt(game.entries, cell, 0),
    notes: replaceAt(game.notes, cell, []),
    undoSteps: withUndoStep(game),
  })
}

/** Undo never changes the mistakes, the hints used, the selected cell or the time. */
export function undo(game: Game): MoveResult {
  const step = game.undoSteps.at(-1)
  if (game.status !== 'playing' || step === undefined) return noCompletion(game)
  return noCompletion({
    ...game,
    entries: step.entries,
    notes: step.notes,
    undoSteps: game.undoSteps.slice(0, -1),
  })
}

/** True when `shown` holds the same cell and digit as `answer`. */
export function shownBefore(answer: CellDigit, shown: readonly CellDigit[]): boolean {
  return shown.some((item) => item.cell === answer.cell && item.digit === answer.digit)
}

/**
 * Counts a hint whose answer the player now sees (ADR-032 point 7). `shown` holds the answers that
 * this game session showed before. The same answer counts once, so a second view adds nothing.
 */
export function revealHint(game: Game, answer: CellDigit, shown: readonly CellDigit[]): Game {
  if (game.status !== 'playing' || shownBefore(answer, shown)) return game
  return { ...game, hintsUsed: game.hintsUsed + 1 }
}

/**
 * Places the answer of the plan, selects its cell and counts the hint as `revealHint` does. A hint
 * is never a mistake. Does nothing for a mistake plan, or for a stale plan whose cell is filled or
 * whose digit is not the solution.
 */
export function fillHint(game: Game, plan: HintPlan, shown: readonly CellDigit[]): MoveResult {
  if (game.status !== 'playing' || plan.kind === 'mistake') return noCompletion(game)
  const { cell, digit } = plan.answer
  if (valueAt(game, cell) !== 0 || game.solution[cell] !== digit) return noCompletion(game)
  return settle(game, {
    ...revealHint(game, plan.answer, shown),
    ...withNumber(game, cell, digit),
    selected: cell,
    undoSteps: withUndoStep(game),
  })
}

export function pause(game: Game): Game {
  return game.status === 'playing' ? { ...game, status: 'paused' } : game
}

export function resume(game: Game): Game {
  return game.status === 'paused' ? { ...game, status: 'playing' } : game
}

/** The app measures `elapsedMs`. SUD-04: the core never reads a clock. */
export function tick(game: Game, elapsedMs: number): Game {
  if (game.status !== 'playing' || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return game
  return { ...game, playedMs: game.playedMs + elapsedMs }
}
