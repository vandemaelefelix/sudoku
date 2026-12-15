import { applyStep, nextStep, stateFromBoard, type CellDigit, type Step, type TechniqueId } from './techniques'
import { valueAt, type Game } from './game'
import { computeCandidates } from './candidates'

/** The namespaced id of each technique. It is apart from the Sudoku ids (ADR-032 amendment, ADR-033). */
export const HINT_TECHNIQUE_ID = {
  nakedSingle: 'tectonic.technique.nakedSingle',
  hiddenSingle: 'tectonic.technique.hiddenSingle',
  sharedNeighbour: 'tectonic.technique.sharedNeighbour',
  nakedSubset: 'tectonic.technique.nakedSubset',
  hiddenSubset: 'tectonic.technique.hiddenSubset',
  trialAndError: 'tectonic.technique.trialAndError',
} as const satisfies Record<TechniqueId, `tectonic.technique.${TechniqueId}`>

export type HintTechniqueId = (typeof HINT_TECHNIQUE_ID)[TechniqueId]

/** A step may have at most this many steps, as in Sudoku (ADR-032 point 4). */
export const MAX_HINT_STEPS = 6

/**
 * What one hint shows.
 * - mistake: the board holds a wrong entry. The hint teaches nothing until the player erases it.
 * - steps: 1 to MAX_HINT_STEPS steps. Only the last step places a digit, its `answer`.
 * - fallback: no technique reaches a placement within MAX_HINT_STEPS steps. `answer` is the empty cell with the fewest candidates.
 */
export type HintPlan =
  | { readonly kind: 'mistake'; readonly cell: number }
  | { readonly kind: 'steps'; readonly steps: readonly Step[]; readonly answer: CellDigit }
  | { readonly kind: 'fallback'; readonly answer: CellDigit }

/** 1 look, 2 technique, 3 why, 4 answer. */
export type HintRung = 1 | 2 | 3 | 4

/**
 * A part of a sentence that each language writes its own way. A cell is an index, row by row. A region is a region id.
 * - cell: one cell, by its row and column.
 * - cells: several cells.
 * - region: a region of the layout.
 * - digits: a list of digits, joined with "and".
 */
export type HintPart =
  | { readonly kind: 'cell'; readonly cell: number }
  | { readonly kind: 'cells'; readonly cells: readonly number[] }
  | { readonly kind: 'region'; readonly region: number }
  | { readonly kind: 'digits'; readonly digits: readonly number[] }

export type HintValue = number | HintPart

/** Every id that hintMessage can give. The app has a message for each one. */
export const HINT_MESSAGE_IDS = [
  'tectonic.hint.mistake',
  'tectonic.hint.fallback',
  'tectonic.hint.technique',
  'tectonic.hint.put',
  'tectonic.hint.remove',
  'tectonic.hint.trialAndError.answer',
  'tectonic.hint.nakedSingle.look',
  'tectonic.hint.nakedSingle.why',
  'tectonic.hint.hiddenSingle.look',
  'tectonic.hint.hiddenSingle.why',
  'tectonic.hint.sharedNeighbour.look',
  'tectonic.hint.sharedNeighbour.why',
  'tectonic.hint.nakedSubset.look',
  'tectonic.hint.nakedSubset.why',
  'tectonic.hint.hiddenSubset.look',
  'tectonic.hint.hiddenSubset.why',
] as const

export type HintMessageId = (typeof HINT_MESSAGE_IDS)[number]

/** One hint card text. The core holds no player text: the app formats the id and the values from its catalogue. */
export type HintMessage = {
  readonly id: HintMessageId
  readonly values: Readonly<Record<string, HintValue>>
  /** Set on the rung 2 message only. */
  readonly technique?: HintTechniqueId
}

const message = (id: HintMessageId, values: Readonly<Record<string, HintValue>> = {}): HintMessage => ({ id, values })
const cell = (index: number): HintPart => ({ kind: 'cell', cell: index })
const cells = (indexes: readonly number[]): HintPart => ({ kind: 'cells', cells: indexes })
const region = (id: number): HintPart => ({ kind: 'region', region: id })
const digits = (list: readonly number[]): HintPart => ({ kind: 'digits', digits: list })

const byNumber = (a: number, b: number): number => a - b
// oxlint-disable-next-line unicorn/no-array-sort -- sorts a fresh array
const unique = (list: readonly number[]): number[] => Array.from(new Set(list)).sort(byNumber)

/** The distance of two cells on the grid, in steps with diagonals. */
function distance(game: Game, a: number, b: number | null): number {
  if (b === null) return 0
  const { cols } = game.layout
  return Math.max(Math.abs(Math.floor(a / cols) - Math.floor(b / cols)), Math.abs((a % cols) - (b % cols)))
}

/** The empty cell with the fewest candidates, then the nearest to the selected cell, then the lowest index. */
function fallbackCell(game: Game, board: readonly number[]): number {
  const lists = computeCandidates(game.layout, board)
  const empty = board.flatMap((value, index) => (value === 0 ? [index] : []))
  empty.sort(
    (a, b) =>
      lists[a]!.length - lists[b]!.length ||
      distance(game, a, game.selected) - distance(game, b, game.selected) ||
      a - b,
  )
  return empty[0]!
}

/**
 * The plan of one hint for the board of `game`. The candidates come from the givens and the entries, never from the
 * notes. The plan changes nothing in the game. A wrong entry gives a mistake plan, as in Sudoku, because the game
 * holds the solution. Returns null when the grid has no empty cell and no wrong entry.
 */
export function planHint(game: Game): HintPlan | null {
  const board = game.givens.map((_, index) => valueAt(game, index))
  const wrong = board.flatMap((value, index) => (value !== 0 && value !== game.solution[index] ? [index] : []))
  wrong.sort((a, b) => distance(game, a, game.selected) - distance(game, b, game.selected) || a - b)
  if (wrong.length > 0) return { kind: 'mistake', cell: wrong[0]! }
  if (!board.includes(0)) return null
  const state = stateFromBoard(game.layout, board)
  const steps: Step[] = []
  // oxlint-disable-next-line no-unmodified-loop-condition -- applyStep changes the state in place
  while (state !== null && steps.length < MAX_HINT_STEPS) {
    const step = nextStep(state)
    if (step === null) break
    steps.push(step)
    if (step.placements.length > 0) return { kind: 'steps', steps, answer: step.placements[0]! }
    if (!applyStep(state, step)) break
  }
  const index = fallbackCell(game, board)
  return { kind: 'fallback', answer: { cell: index, digit: game.solution[index]! } }
}

/** The rungs a step offers. Trial and error has no short why, so it offers the answer only. */
export function rungsOf(step: Step): readonly HintRung[] {
  return step.technique === 'trialAndError' ? [4] : [1, 2, 3, 4]
}

function answerOf(step: Step): HintMessage {
  const placed = step.placements[0]
  if (placed !== undefined) return message('tectonic.hint.put', { cell: cell(placed.cell), digit: placed.digit })
  if (step.technique === 'trialAndError') {
    return message('tectonic.hint.trialAndError.answer', { cell: cell(step.pattern[0]!), digit: step.digits[0]! })
  }
  return message('tectonic.hint.remove', {
    cells: cells(unique(step.eliminations.map((item) => item.cell))),
    digits: digits(unique(step.eliminations.map((item) => item.digit))),
  })
}

function lookOf(step: Step): HintMessage {
  const area = region(step.region ?? 0)
  switch (step.technique) {
    case 'nakedSingle':
      return message('tectonic.hint.nakedSingle.look', { cell: cell(step.pattern[0]!) })
    case 'hiddenSingle':
      return message('tectonic.hint.hiddenSingle.look', { region: area, digit: step.digits[0]! })
    case 'sharedNeighbour':
      return message('tectonic.hint.sharedNeighbour.look', { region: area, digit: step.digits[0]! })
    case 'nakedSubset':
      return message('tectonic.hint.nakedSubset.look', { region: area })
    case 'hiddenSubset':
      return message('tectonic.hint.hiddenSubset.look', { region: area })
    case 'trialAndError':
      throw new RangeError('Trial and error has no look rung')
  }
}

function whyOf(step: Step): HintMessage {
  const area = region(step.region ?? 0)
  switch (step.technique) {
    case 'nakedSingle':
      return message('tectonic.hint.nakedSingle.why', { cell: cell(step.pattern[0]!), digit: step.digits[0]! })
    case 'hiddenSingle':
      return message('tectonic.hint.hiddenSingle.why', {
        region: area,
        cell: cell(step.pattern[0]!),
        digit: step.digits[0]!,
      })
    case 'sharedNeighbour':
      return message('tectonic.hint.sharedNeighbour.why', {
        region: area,
        digit: step.digits[0]!,
        cells: cells(step.pattern),
        targets: cells(unique(step.eliminations.map((item) => item.cell))),
      })
    case 'nakedSubset':
    case 'hiddenSubset':
      return message(`tectonic.hint.${step.technique}.why`, {
        region: area,
        cells: cells(step.pattern),
        digits: digits(step.digits),
      })
    case 'trialAndError':
      throw new RangeError('Trial and error has no why rung')
  }
}

/**
 * The card message of one rung of one step. A mistake plan and a fallback plan have one card each, so they ignore
 * `stepIndex` and `rung`. Throws a RangeError when the plan has no step at `stepIndex`, or when the rung is not one
 * of `rungsOf` for the step.
 */
export function hintMessage(plan: HintPlan, stepIndex: number, rung: HintRung): HintMessage {
  switch (plan.kind) {
    case 'mistake':
      return message('tectonic.hint.mistake', { cell: cell(plan.cell) })
    case 'fallback':
      return message('tectonic.hint.fallback', { cell: cell(plan.answer.cell), digit: plan.answer.digit })
    case 'steps':
      break
  }
  const step = plan.steps[stepIndex]
  if (step === undefined) throw new RangeError(`The plan has no step ${stepIndex}`)
  if (!rungsOf(step).includes(rung)) throw new RangeError(`The step has no rung ${rung}`)
  switch (rung) {
    case 1:
      return lookOf(step)
    case 2:
      return { ...message('tectonic.hint.technique'), technique: HINT_TECHNIQUE_ID[step.technique] }
    case 3:
      return whyOf(step)
    case 4:
      return answerOf(step)
  }
}
