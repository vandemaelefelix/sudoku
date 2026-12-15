import { MAX_MISTAKES, UNDO_LIMIT } from '../common/constants'
import type { Game, GameStatus } from './game'
import { makeLayout } from './layout'

export const TECTONIC_SAVED_GAME_VERSION = 1

/** A Tectonic game with the time and the hints that the history needs. */
export type TectonicSession = Game & { readonly playedMs: number; readonly hintsUsed: number }

/**
 * A Tectonic game as plain JSON data. The `game` field keeps a Sudoku decoder from loading it (TF-62).
 * Change TECTONIC_SAVED_GAME_VERSION when this shape changes.
 */
export type TectonicSavedGame = {
  game: 'tectonic'
  version: typeof TECTONIC_SAVED_GAME_VERSION
  rows: number
  cols: number
  regionOf: number[]
  givens: number[]
  solution: number[]
  entries: number[]
  notes: number[][]
  selected: number | null
  mistakes: number
  hintsUsed: number
  playedMs: number
  status: GameStatus
  undoSteps: { entries: number[]; notes: number[][] }[]
}

const STATUSES: readonly GameStatus[] = ['playing', 'lost', 'won']

export function toTectonicSavedGame(session: TectonicSession): TectonicSavedGame {
  return {
    game: 'tectonic',
    version: TECTONIC_SAVED_GAME_VERSION,
    rows: session.layout.rows,
    cols: session.layout.cols,
    regionOf: [...session.layout.regionOf],
    givens: [...session.givens],
    solution: [...session.solution],
    entries: [...session.entries],
    notes: session.notes.map((cellNotes) => [...cellNotes]),
    selected: session.selected,
    mistakes: session.mistakes,
    hintsUsed: session.hintsUsed,
    playedMs: session.playedMs,
    status: session.status,
    undoSteps: session.undoSteps.map((step) => ({
      entries: [...step.entries],
      notes: step.notes.map((cellNotes) => [...cellNotes]),
    })),
  }
}

/** Throws a RangeError when `value` is not a valid Tectonic saved game of this version. */
export function fromTectonicSavedGame(value: unknown): TectonicSession {
  const saved = record(value, 'The saved game')
  if (saved.game !== 'tectonic')
    throw new RangeError(`The saved game is of the game ${String(saved.game)}, not tectonic`)
  if (saved.version !== TECTONIC_SAVED_GAME_VERSION) {
    throw new RangeError(`The saved game version ${String(saved.version)} is not ${TECTONIC_SAVED_GAME_VERSION}`)
  }
  const layout = makeLayout(
    whole(saved.rows, 'rows', 1, 100),
    whole(saved.cols, 'cols', 1, 100),
    numbers(saved.regionOf, 'regionOf'),
  )
  const total = layout.rows * layout.cols
  const cells = (name: string, items: unknown) => {
    const found = numbers(items, name)
    if (found.length !== total) throw new RangeError(`The ${name} have ${found.length} cells, not ${total}`)
    return found
  }
  const cellNotes = (name: string, items: unknown) => {
    const found = list(items, name)
    if (found.length !== total) throw new RangeError(`The ${name} have ${found.length} cells, not ${total}`)
    return found.map((item) => numbers(item, name))
  }
  const steps = list(saved.undoSteps, 'undoSteps')
  if (steps.length > UNDO_LIMIT) throw new RangeError(`More than ${UNDO_LIMIT} undo steps`)
  const status = STATUSES.find((item) => item === saved.status)
  if (status === undefined) throw new RangeError(`The status ${String(saved.status)} is not known`)
  const playedMs = saved.playedMs
  if (typeof playedMs !== 'number' || !Number.isFinite(playedMs) || playedMs < 0) {
    throw new RangeError(`The time played ${String(playedMs)} is not a duration`)
  }
  return {
    layout,
    givens: cells('givens', saved.givens),
    solution: cells('solution', saved.solution),
    entries: cells('entries', saved.entries),
    notes: cellNotes('notes', saved.notes),
    selected: saved.selected === null ? null : whole(saved.selected, 'selected', 0, total - 1),
    mistakes: whole(saved.mistakes, 'mistakes', 0, MAX_MISTAKES),
    hintsUsed: whole(saved.hintsUsed, 'hintsUsed', 0, Number.MAX_SAFE_INTEGER),
    playedMs,
    status,
    undoSteps: steps.map((item, index) => {
      const step = record(item, `Undo step ${index}`)
      return {
        entries: cells(`undo step ${index} entries`, step.entries),
        notes: cellNotes(`undo step ${index} notes`, step.notes),
      }
    }),
  }
}

function record(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new RangeError(`${name} is not an object`)
  }
  return value as Record<string, unknown>
}

function list(value: unknown, name: string): unknown[] {
  if (!Array.isArray(value)) throw new RangeError(`The ${name} are not a list`)
  return value
}

function numbers(value: unknown, name: string): number[] {
  const items = list(value, name)
  if (!items.every((item) => typeof item === 'number')) {
    throw new RangeError(`The ${name} hold a value that is not a number`)
  }
  return items as number[]
}

function whole(value: unknown, name: string, lowest: number, highest: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < lowest || value > highest) {
    throw new RangeError(`The ${name} value ${String(value)} is outside ${lowest} to ${highest}`)
  }
  return value
}
