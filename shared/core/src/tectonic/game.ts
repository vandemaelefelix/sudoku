import { MAX_MISTAKES, UNDO_LIMIT } from '../common/constants'
import { peersOf, regionSizeOf, type Layout } from './layout'
import { findConflicts } from './rules'
import { solve } from './solver'

/** `lost` follows the third mistake. `won` follows the last correct number. */
export type GameStatus = 'playing' | 'lost' | 'won'

/** The entries and notes before one edit action. */
export type UndoStep = {
  readonly entries: readonly number[]
  readonly notes: readonly (readonly number[])[]
}

/** Every array holds one value per cell, row by row. 0 marks an empty cell. */
export type Game = {
  readonly layout: Layout
  readonly givens: readonly number[]
  readonly solution: readonly number[]
  /** 0 on every cell with a given. */
  readonly entries: readonly number[]
  /** Sorted. Each digit is 1 to the size of the region of its cell. Empty on a cell with a given or an entry. */
  readonly notes: readonly (readonly number[])[]
  readonly selected: number | null
  readonly mistakes: number
  readonly status: GameStatus
  /** Oldest first, at most UNDO_LIMIT steps. */
  readonly undoSteps: readonly UndoStep[]
}

export type NewGame = {
  readonly layout: Layout
  readonly givens: readonly number[]
  readonly solution: readonly number[]
}

/** Throws a RangeError when the arrays do not fit the layout, a given differs from the solution or the solution breaks a rule. */
export function createGame({ layout, givens, solution }: NewGame): Game {
  const total = layout.rows * layout.cols
  if (givens.length !== total || solution.length !== total) {
    throw new RangeError(`The givens and the solution need ${total} cells`)
  }
  for (let cell = 0; cell < total; cell++) {
    const digit = solution[cell]!
    if (!Number.isInteger(digit) || digit < 1 || digit > regionSizeOf(layout, cell)) {
      throw new RangeError(`The solution holds ${digit} in cell ${cell}, outside 1 to ${regionSizeOf(layout, cell)}`)
    }
    if (givens[cell] !== 0 && givens[cell] !== digit) {
      throw new RangeError(`The given ${givens[cell]} in cell ${cell} differs from the solution`)
    }
  }
  if (findConflicts(layout, solution).length > 0) throw new RangeError('The solution breaks a rule')
  return {
    layout,
    givens: [...givens],
    solution: [...solution],
    entries: givens.map(() => 0),
    notes: givens.map(() => []),
    selected: null,
    mistakes: 0,
    status: 'playing',
    undoSteps: [],
  }
}

/** Starts a game of a puzzle and its own solution. Throws a RangeError when the puzzle has no unique solution. */
export function createGameFromPuzzle(layout: Layout, givens: readonly number[]): Game {
  const result = solve({ layout, givens }, 2)
  if (result.count !== 1) throw new RangeError(`The puzzle has ${result.count === 0 ? 'no' : 'several'} solutions`)
  return createGame({ layout, givens, solution: result.solution! })
}

/** The digit of the cell: its given, else its entry, else 0. */
export function valueAt(game: Game, cell: number): number {
  return game.givens[cell] || game.entries[cell]!
}

export function isSolved(game: Game): boolean {
  return game.solution.every((digit, cell) => valueAt(game, cell) === digit)
}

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

/** Sets a digit, empties the notes of its cell and removes the digit from the notes of its peers. */
function withNumber(game: Game, cell: number, digit: number): Pick<Game, 'entries' | 'notes'> {
  const peers = new Set(peersOf(game.layout)[cell])
  return {
    entries: replaceAt(game.entries, cell, digit),
    notes: game.notes.map((cellNotes, other) => {
      if (other === cell) return []
      return peers.has(other) ? cellNotes.filter((note) => note !== digit) : cellNotes
    }),
  }
}

/** Throws a RangeError for a cell outside the grid. Returns the same game when the game is over. */
export function select(game: Game, cell: number | null): Game {
  if (cell !== null && (!Number.isInteger(cell) || cell < 0 || cell >= game.solution.length)) {
    throw new RangeError(`Cell ${cell} is outside the grid`)
  }
  if (game.status !== 'playing' || game.selected === cell) return game
  return { ...game, selected: cell }
}

/**
 * Puts the digit in the selected cell. The same digit again empties the cell. A digit that differs
 * from the solution is a mistake (TF-12). Returns the same game when nothing can change.
 */
export function place(game: Game, digit: number): Game {
  const cell = editableCell(game)
  if (cell === null || !Number.isInteger(digit) || digit < 1 || digit > regionSizeOf(game.layout, cell)) return game
  if (game.entries[cell] === digit) {
    return { ...game, entries: replaceAt(game.entries, cell, 0), undoSteps: withUndoStep(game) }
  }
  const next: Game = { ...game, ...withNumber(game, cell, digit), undoSteps: withUndoStep(game) }
  if (digit !== game.solution[cell]) {
    const mistakes = game.mistakes + 1
    return { ...next, mistakes, status: mistakes >= MAX_MISTAKES ? 'lost' : 'playing' }
  }
  return isSolved(next) ? { ...next, status: 'won' } : next
}

/** Adds or removes a note. A note is 1 to the size of the region of the cell. Only an empty cell takes notes. */
export function toggleNote(game: Game, digit: number): Game {
  const cell = editableCell(game)
  if (cell === null || game.entries[cell] !== 0) return game
  if (!Number.isInteger(digit) || digit < 1 || digit > regionSizeOf(game.layout, cell)) return game
  const current = game.notes[cell]!
  const cellNotes = current.includes(digit)
    ? current.filter((note) => note !== digit)
    : Array.from({ length: regionSizeOf(game.layout, cell) }, (_, k) => k + 1).filter(
        (note) => note === digit || current.includes(note),
      )
  return { ...game, notes: replaceAt(game.notes, cell, cellNotes), undoSteps: withUndoStep(game) }
}

export function erase(game: Game): Game {
  const cell = editableCell(game)
  if (cell === null || (game.entries[cell] === 0 && game.notes[cell]!.length === 0)) return game
  return {
    ...game,
    entries: replaceAt(game.entries, cell, 0),
    notes: replaceAt(game.notes, cell, []),
    undoSteps: withUndoStep(game),
  }
}

/** Undo never changes the mistakes or the selected cell. */
export function undo(game: Game): Game {
  const step = game.undoSteps.at(-1)
  if (game.status !== 'playing' || step === undefined) return game
  return { ...game, entries: step.entries, notes: step.notes, undoSteps: game.undoSteps.slice(0, -1) }
}
