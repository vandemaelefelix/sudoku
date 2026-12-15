import {
  applyStep,
  copyState,
  findHiddenSingle,
  findHiddenSubset,
  findNakedSingle,
  findNakedSubset,
  findSharedNeighbour,
  findTrialAndError,
  nextStep,
  stateFromBoard,
  type CellDigit,
  type Finder,
  type State,
  type Step,
  type TechniqueId,
} from './techniques'
import type { Layout } from './layout'
import { valueAt, type Game } from './game'
import { computeCandidates } from './candidates'

/**
 * The namespaced id of each technique. The Sudoku engine uses bare ids such as "nakedSingle", so a Tectonic id never
 * equals a Sudoku id (ADR-032 amendment, ADR-033). `Step.technique` stays bare: only the rung 2 message carries this id.
 */
export const HINT_TECHNIQUE_ID = {
  nakedSingle: 'tectonic.technique.nakedSingle',
  hiddenSingle: 'tectonic.technique.hiddenSingle',
  sharedNeighbour: 'tectonic.technique.sharedNeighbour',
  nakedSubset: 'tectonic.technique.nakedSubset',
  hiddenSubset: 'tectonic.technique.hiddenSubset',
  trialAndError: 'tectonic.technique.trialAndError',
} as const satisfies Record<TechniqueId, `tectonic.technique.${TechniqueId}`>

export type HintTechniqueId = (typeof HINT_TECHNIQUE_ID)[TechniqueId]

/**
 * The catalogue keys that the app needs for the rung 2 message of each technique: its name and its definition (TF-30).
 * The keys derive from the id: `<id>.name` and `<id>.definition`.
 */
export const HINT_TECHNIQUE_TEXT_KEYS: readonly string[] = Object.values(HINT_TECHNIQUE_ID).flatMap((id) => [
  `${id}.name`,
  `${id}.definition`,
])

/** A plan may have at most this many steps, as in Sudoku (ADR-032 point 4). */
export const MAX_HINT_STEPS = 6

/**
 * What one hint shows.
 * - mistake: the board holds a wrong entry. The hint teaches nothing until the player erases it.
 * - steps: 1 to MAX_HINT_STEPS steps. Only the last step places a digit, its `answer`.
 * - fallback: no technique reaches a placement within MAX_HINT_STEPS steps after pruning. `answer` is the empty cell with the fewest candidates.
 */
export type HintPlan =
  | { readonly kind: 'mistake'; readonly cell: number }
  | { readonly kind: 'steps'; readonly layout: Layout; readonly steps: readonly Step[]; readonly answer: CellDigit }
  | { readonly kind: 'fallback'; readonly answer: CellDigit }

/** 1 look, 2 technique, 3 why, 4 answer. */
export type HintRung = 1 | 2 | 3 | 4

/**
 * A part of a sentence that each language writes its own way. A cell is an index, row by row. A region is a region id.
 * - cell: one cell, by its row and column.
 * - cells: several cells.
 * - region: a region of the layout, with its cells so that the app can highlight it.
 * - digits: a list of digits, joined with "and".
 */
export type HintPart =
  | { readonly kind: 'cell'; readonly cell: number }
  | { readonly kind: 'cells'; readonly cells: readonly number[] }
  | { readonly kind: 'region'; readonly region: number; readonly cells: readonly number[] }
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
function region(layout: Layout, step: Step): HintPart {
  if (step.region === undefined) throw new RangeError(`The ${step.technique} step has no region`)
  return { kind: 'region', region: step.region, cells: layout.regions[step.region]! }
}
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
 * The rungs of one step of the plan. Trial and error has no short why, so it offers the answer only. A mistake plan
 * and a fallback plan have one card each: [4].
 */
export function rungsOf(plan: HintPlan, stepIndex: number): readonly HintRung[] {
  if (plan.kind !== 'steps') return [4]
  const step = plan.steps[stepIndex]
  if (step === undefined) throw new RangeError(`The plan has no step ${stepIndex}`)
  return step.technique === 'trialAndError' ? [4] : [1, 2, 3, 4]
}

const FINDER: Record<TechniqueId, Finder> = {
  nakedSingle: findNakedSingle,
  hiddenSingle: findHiddenSingle,
  sharedNeighbour: findSharedNeighbour,
  nakedSubset: findNakedSubset,
  hiddenSubset: findHiddenSubset,
  trialAndError: findTrialAndError,
}

/** True when each step, in order, is still the step that its technique finds once the steps before it apply. */
function replays(steps: readonly Step[], start: State): boolean {
  const state = copyState(start)
  for (const step of steps) {
    const found = FINDER[step.technique](state)
    if (found === null || JSON.stringify(found) !== JSON.stringify(step)) return false
    if (!applyStep(state, step)) return false
  }
  return true
}

/**
 * The search can take an elimination that the placement does not need. Each step that the rest of the plan can do
 * without goes, so every step leads to the placement (ADR-032 point 4). The check is strict: a step stays when a
 * later step would no longer be the first that its technique finds.
 */
function pruned(steps: readonly Step[], start: State): readonly Step[] {
  let kept = steps
  for (let index = kept.length - 2; index >= 0; index--) {
    const without = kept.filter((_, other) => other !== index)
    if (replays(without, start)) kept = without
  }
  return kept
}

/**
 * The plan of one hint for the board of `game`. The candidates come from the givens and the entries, never from the
 * notes. The plan changes nothing in the game. A wrong entry gives a mistake plan, as in Sudoku, because the game
 * holds the solution. Returns null when the grid has no empty cell and no wrong entry.
 * The search runs up to four times `maxSteps` steps, then pruning cuts the plan. A plan that is still longer than
 * `maxSteps`, or a board where no step is left, gives the fallback plan.
 */
export function planHint(game: Game, maxSteps = MAX_HINT_STEPS): HintPlan | null {
  const board = game.givens.map((_, index) => valueAt(game, index))
  const wrong = board.flatMap((value, index) => (value !== 0 && value !== game.solution[index] ? [index] : []))
  wrong.sort((a, b) => distance(game, a, game.selected) - distance(game, b, game.selected) || a - b)
  if (wrong.length > 0) return { kind: 'mistake', cell: wrong[0]! }
  if (!board.includes(0)) return null
  const start = stateFromBoard(game.layout, board)
  if (start !== null) {
    const state = copyState(start)
    const steps: Step[] = []
    // oxlint-disable-next-line no-unmodified-loop-condition -- applyStep changes the state in place
    while (steps.length < 4 * maxSteps) {
      const step = nextStep(state)
      if (step === null) break
      steps.push(step)
      if (step.placements.length > 0) {
        const kept = pruned(steps, start)
        if (kept.length > maxSteps) break
        return { kind: 'steps', layout: game.layout, steps: kept, answer: step.placements[0]! }
      }
      if (!applyStep(state, step)) break
    }
  }
  const index = fallbackCell(game, board)
  return { kind: 'fallback', answer: { cell: index, digit: game.solution[index]! } }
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

function lookOf(layout: Layout, step: Step): HintMessage {
  const area = () => region(layout, step)
  switch (step.technique) {
    case 'nakedSingle':
      return message('tectonic.hint.nakedSingle.look', { cell: cell(step.pattern[0]!) })
    case 'hiddenSingle':
      return message('tectonic.hint.hiddenSingle.look', { region: area(), digit: step.digits[0]! })
    case 'sharedNeighbour':
      return message('tectonic.hint.sharedNeighbour.look', { region: area(), digit: step.digits[0]! })
    case 'nakedSubset':
      return message('tectonic.hint.nakedSubset.look', { region: area() })
    case 'hiddenSubset':
      return message('tectonic.hint.hiddenSubset.look', { region: area() })
    case 'trialAndError':
      throw new RangeError('Trial and error has no look rung')
  }
}

function whyOf(layout: Layout, step: Step): HintMessage {
  const area = () => region(layout, step)
  switch (step.technique) {
    case 'nakedSingle':
      return message('tectonic.hint.nakedSingle.why', { cell: cell(step.pattern[0]!), digit: step.digits[0]! })
    case 'hiddenSingle':
      return message('tectonic.hint.hiddenSingle.why', {
        region: area(),
        cell: cell(step.pattern[0]!),
        digit: step.digits[0]!,
      })
    case 'sharedNeighbour':
      return message('tectonic.hint.sharedNeighbour.why', {
        region: area(),
        digit: step.digits[0]!,
        cells: cells(step.pattern),
        targets: cells(unique(step.eliminations.map((item) => item.cell))),
      })
    case 'nakedSubset':
    case 'hiddenSubset':
      return message(`tectonic.hint.${step.technique}.why`, {
        region: area(),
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
  if (!rungsOf(plan, stepIndex).includes(rung)) throw new RangeError(`The step has no rung ${rung}`)
  switch (rung) {
    case 1:
      return lookOf(plan.layout, step)
    case 2:
      return { ...message('tectonic.hint.technique'), technique: HINT_TECHNIQUE_ID[step.technique] }
    case 3:
      return whyOf(plan.layout, step)
    case 4:
      return answerOf(step)
  }
}
