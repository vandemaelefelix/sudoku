import { MAX_MISTAKES, UNDO_LIMIT } from '../common/constants'
import { createGame, isSolved, type Game, type GameStatus } from './game'
import { makeLayout, MAX_REGION_SIZE, regionSizeOf } from './layout'
import { MIN_MAX_REGION_SIZE } from './generator'

export const TECTONIC_SAVED_GAME_VERSION = 1

/** A Tectonic game with the time, hints and optional maximum region size that history and retry need. */
export type TectonicSession = Game & {
  readonly playedMs: number
  readonly hintsUsed: number
  readonly maxRegionSize?: number
}

/**
 * A Tectonic game as plain JSON data. The `game` field keeps a Sudoku decoder from loading it (TF-62).
 * `maxRegionSize` stays optional so version 1 saves without it still load (ADR-036).
 */
export type TectonicSavedGame = {
  game: 'tectonic'
  version: typeof TECTONIC_SAVED_GAME_VERSION
  rows: number
  cols: number
  maxRegionSize?: number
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
    ...(session.maxRegionSize === undefined ? {} : { maxRegionSize: session.maxRegionSize }),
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
  // createGame checks the solution against the regions and the rules, and the givens against the solution.
  const base = createGame({
    layout,
    givens: cells('givens', saved.givens),
    solution: cells('solution', saved.solution),
  })
  const entries = entriesOf('entries', saved.entries)
  const steps = list(saved.undoSteps, 'undoSteps')
  if (steps.length > UNDO_LIMIT) throw new RangeError(`More than ${UNDO_LIMIT} undo steps`)
  const status = STATUSES.find((item) => item === saved.status)
  if (status === undefined) throw new RangeError(`The status ${String(saved.status)} is not known`)
  const playedMs = saved.playedMs
  if (typeof playedMs !== 'number' || !Number.isFinite(playedMs) || playedMs < 0) {
    throw new RangeError(`The time played ${String(playedMs)} is not a duration`)
  }
  const mistakes = whole(saved.mistakes, 'mistakes', 0, MAX_MISTAKES)
  const maxRegionSize =
    saved.maxRegionSize === undefined
      ? undefined
      : whole(saved.maxRegionSize, 'maxRegionSize', MIN_MAX_REGION_SIZE, MAX_REGION_SIZE)
  const game: TectonicSession = {
    ...base,
    entries,
    notes: notesOf('notes', saved.notes, entries),
    selected: saved.selected === null ? null : whole(saved.selected, 'selected', 0, total - 1),
    mistakes,
    hintsUsed: whole(saved.hintsUsed, 'hintsUsed', 0, Number.MAX_SAFE_INTEGER),
    playedMs,
    status,
    ...(maxRegionSize === undefined ? {} : { maxRegionSize }),
    undoSteps: steps.map((item, index) => {
      const step = record(item, `Undo step ${index}`)
      const stepEntries = entriesOf(`undo step ${index} entries`, step.entries)
      return { entries: stepEntries, notes: notesOf(`undo step ${index} notes`, step.notes, stepEntries) }
    }),
  }
  if ((status === 'lost') !== (mistakes === MAX_MISTAKES)) {
    throw new RangeError(`The status ${status} does not fit ${mistakes} mistakes`)
  }
  if ((status === 'won') !== isSolved(game)) throw new RangeError(`The status ${status} does not fit the grid`)
  return game

  /** One digit per cell: 0, or 1 to the size of the region. A cell with a given has 0. */
  function entriesOf(name: string, items: unknown): number[] {
    const found = cells(name, items)
    found.forEach((digit, cell) => {
      if (
        !Number.isInteger(digit) ||
        digit < 0 ||
        digit > regionSizeOf(layout, cell) ||
        (digit !== 0 && base.givens[cell] !== 0)
      ) {
        throw new RangeError(`The ${name} hold ${digit} in cell ${cell}, which is not possible`)
      }
    })
    return found
  }

  /** Sorted digits 1 to the size of the region, without repeats, only on a cell without a given or an entry. */
  function notesOf(name: string, items: unknown, filled: readonly number[]): number[][] {
    const found = list(items, name)
    if (found.length !== total) throw new RangeError(`The ${name} have ${found.length} cells, not ${total}`)
    return found.map((item, cell) => {
      const digits = numbers(item, name)
      const sorted = digits.every(
        (digit, index) =>
          Number.isInteger(digit) &&
          digit >= 1 &&
          digit <= regionSizeOf(layout, cell) &&
          (index === 0 || digit > digits[index - 1]!),
      )
      if (!sorted || (digits.length > 0 && (base.givens[cell] !== 0 || filled[cell] !== 0))) {
        throw new RangeError(`The ${name} hold notes that are not possible in cell ${cell}`)
      }
      return digits
    })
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
