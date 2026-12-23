import type { Level } from '../common/level'
import { computeCandidates } from './candidates'
import { findConflicts } from './rules'
import { peersOf, touching, type Layout } from './layout'

export type TechniqueId =
  | 'nakedSingle'
  | 'hiddenSingle'
  | 'sharedNeighbour'
  | 'nakedSubset'
  | 'hiddenSubset'
  | 'trialAndError'

/** The finders run in this order, the easiest first. */
export const TECHNIQUE_ORDER: readonly TechniqueId[] = [
  'nakedSingle',
  'hiddenSingle',
  'sharedNeighbour',
  'nakedSubset',
  'hiddenSubset',
  'trialAndError',
]

/** A Record, so that a new technique id fails the typecheck until it has a level (ADR-036). */
export const TECHNIQUE_LEVEL: Record<TechniqueId, Level> = {
  nakedSingle: 'easy',
  hiddenSingle: 'easy',
  sharedNeighbour: 'medium',
  nakedSubset: 'hard',
  hiddenSubset: 'hard',
  trialAndError: 'expert',
}

export type CellDigit = { readonly cell: number; readonly digit: number }

/**
 * One deduction. A step has at least one placement or one elimination. The lists are sorted: placements and eliminations by cell, then digit, and the pattern by cell.
 * The hint engine explains a step from `region`, `pattern` and `digits`.
 */
export type Step = {
  readonly technique: TechniqueId
  readonly placements: readonly CellDigit[]
  readonly eliminations: readonly CellDigit[]
  /** The region that holds the pattern. It is absent for a naked single and for trial and error. */
  readonly region?: number
  /** The cells that justify the step. For trial and error it is the cell that gets the trial digit. */
  readonly pattern: readonly number[]
  /** The digits of the pattern. For trial and error it is the trial digit. */
  readonly digits: readonly number[]
}

/**
 * The digits that can still go in each cell, as bit masks: bit d - 1 is set while the digit d is
 * possible. A cell with a digit has `values[cell] > 0` and only that bit.
 */
export type State = {
  readonly layout: Layout
  readonly peers: readonly (readonly number[])[]
  readonly cands: number[]
  readonly values: number[]
}

export const bitCount = (mask: number): number => {
  let count = 0
  for (let rest = mask; rest !== 0; rest &= rest - 1) count++
  return count
}
const digitsOf = (mask: number): number[] => {
  const digits: number[] = []
  for (let rest = mask; rest !== 0; rest &= rest - 1) digits.push(32 - Math.clz32(rest & -rest))
  return digits
}
const bitOf = (digit: number): number => 1 << (digit - 1)

/**
 * The state of a board. It is null when the board breaks a rule or a cell has no digit left.
 * The notes of the player are not an input: the candidates come from the board only.
 */
export function stateFromBoard(layout: Layout, board: readonly number[]): State | null {
  const near = touching(layout.rows, layout.cols)
  const peers = peersOf(layout, near)
  if (findConflicts(layout, board, near).length > 0) return null
  const lists = computeCandidates(layout, board, peers)
  const cands = lists.map((digits, cell) =>
    board[cell] !== 0 ? bitOf(board[cell]!) : digits.reduce((mask, digit) => mask | bitOf(digit), 0),
  )
  if (cands.some((mask) => mask === 0)) return null
  return { layout, peers, cands, values: [...board] }
}

export function copyState(state: State): State {
  return { ...state, cands: [...state.cands], values: [...state.values] }
}

export const isFull = (state: State): boolean => !state.values.includes(0)

const openCells = (state: State, cells: readonly number[]): number[] => cells.filter((cell) => state.values[cell] === 0)

/** Masks over the open cells of a region: the digits possible in one cell or more, and in two cells or more. */
function tally(state: State, cells: readonly number[]): { once: number; twice: number; placed: number } {
  let once = 0
  let twice = 0
  let placed = 0
  for (const cell of cells) {
    if (state.values[cell] !== 0) placed |= bitOf(state.values[cell]!)
    else {
      twice |= once & state.cands[cell]!
      once |= state.cands[cell]!
    }
  }
  return { once, twice, placed }
}

/** False when the digit is not a candidate or it empties a peer. */
export function placeDigit(state: State, cell: number, digit: number): boolean {
  const bit = bitOf(digit)
  if ((state.cands[cell]! & bit) === 0) return false
  state.values[cell] = digit
  state.cands[cell] = bit
  for (const peer of state.peers[cell]!) {
    const mask = state.cands[peer]!
    if ((mask & bit) === 0) continue
    if (mask === bit) return false
    state.cands[peer] = mask & ~bit
  }
  return true
}

/** False when the cell has no digit left. */
export function eliminateDigit(state: State, cell: number, digit: number): boolean {
  state.cands[cell] = state.cands[cell]! & ~bitOf(digit)
  return state.cands[cell] !== 0
}

/** Naked and hidden singles until nothing changes, as one bulk move. False on a contradiction. */
export function propagate(state: State): boolean {
  const { cands, values } = state
  let changed = true
  while (changed) {
    changed = false
    for (let cell = 0; cell < cands.length; cell++) {
      const mask = cands[cell]!
      if (values[cell] === 0 && mask !== 0 && (mask & (mask - 1)) === 0) {
        if (!placeDigit(state, cell, digitsOf(mask)[0]!)) return false
        changed = true
      }
    }
    for (const cells of state.layout.regions) {
      const { once, twice, placed } = tally(state, cells)
      if ((once | placed) !== (1 << cells.length) - 1) return false
      for (let singles = once & ~twice; singles !== 0; singles &= singles - 1) {
        const bit = singles & -singles
        const cell = cells.find((c) => values[c] === 0 && (cands[c]! & bit) !== 0)
        if (cell === undefined || !placeDigit(state, cell, digitsOf(bit)[0]!)) return false
        changed = true
      }
    }
  }
  return true
}

export type Finder = (state: State) => Step | null

const rawNakedSingle: Finder = (state) => {
  for (let cell = 0; cell < state.cands.length; cell++) {
    const mask = state.cands[cell]!
    if (state.values[cell] === 0 && mask !== 0 && (mask & (mask - 1)) === 0) {
      const digit = digitsOf(mask)[0]!
      return {
        technique: 'nakedSingle',
        placements: [{ cell, digit }],
        eliminations: [],
        pattern: [cell],
        digits: [digit],
      }
    }
  }
  return null
}

const rawHiddenSingle: Finder = (state) => {
  for (let region = 0; region < state.layout.regions.length; region++) {
    const cells = state.layout.regions[region]!
    const { once, twice } = tally(state, cells)
    const unique = once & ~twice
    if (unique === 0) continue
    const bit = unique & -unique
    const cell = cells.find((c) => state.values[c] === 0 && (state.cands[c]! & bit) !== 0)!
    const digit = digitsOf(bit)[0]!
    return {
      technique: 'hiddenSingle',
      placements: [{ cell, digit }],
      eliminations: [],
      region,
      pattern: [cell],
      digits: [digit],
    }
  }
  return null
}

/** A digit that fits only in cells of one region, and all of them touch another cell. That cell loses the digit. */
const rawSharedNeighbour: Finder = (state) => {
  const { regions } = state.layout
  for (let region = 0; region < regions.length; region++) {
    const open = openCells(state, regions[region]!)
    let free = 0
    for (const cell of open) free |= state.cands[cell]!
    for (const digit of digitsOf(free)) {
      const bit = bitOf(digit)
      const holders = open.filter((cell) => (state.cands[cell]! & bit) !== 0)
      if (holders.length < 2) continue
      const shared = state.peers[holders[0]!]!.filter((other) => holders.every((h) => state.peers[h]!.includes(other)))
      const hit = shared.filter((other) => state.values[other] === 0 && (state.cands[other]! & bit) !== 0)
      if (hit.length === 0) continue
      hit.sort((a, b) => a - b)
      return {
        technique: 'sharedNeighbour',
        placements: [],
        eliminations: hit.map((cell) => ({ cell, digit })),
        region,
        pattern: holders,
        digits: [digit],
      }
    }
  }
  return null
}

function* combinations<T>(items: readonly T[], size: number, start = 0, head: T[] = []): Generator<T[]> {
  if (head.length === size) {
    yield head
    return
  }
  for (let k = start; k < items.length; k++) yield* combinations(items, size, k + 1, [...head, items[k]!])
}

/** Two or three cells of a region that hold only as many digits between them. The other cells lose those digits. */
const rawNakedSubset: Finder = (state) => {
  const { regions } = state.layout
  for (let region = 0; region < regions.length; region++) {
    const open = openCells(state, regions[region]!)
    for (const size of [2, 3]) {
      if (open.length <= size) break
      for (const combo of combinations(open, size)) {
        const union = combo.reduce((mask, cell) => mask | state.cands[cell]!, 0)
        if (bitCount(union) !== size) continue
        const eliminations = open
          .filter((cell) => !combo.includes(cell))
          .flatMap((cell) => digitsOf(state.cands[cell]! & union).map((digit) => ({ cell, digit })))
        if (eliminations.length > 0) {
          return {
            technique: 'nakedSubset',
            placements: [],
            eliminations,
            region,
            pattern: combo,
            digits: digitsOf(union),
          }
        }
      }
    }
  }
  return null
}

/** Two or three digits of a region that fit only in as many cells. Those cells lose every other digit. */
const rawHiddenSubset: Finder = (state) => {
  const { regions } = state.layout
  for (let region = 0; region < regions.length; region++) {
    const open = openCells(state, regions[region]!)
    const free = digitsOf(open.reduce((mask, cell) => mask | state.cands[cell]!, 0))
    for (const size of [2, 3]) {
      if (open.length <= size) break
      for (const digits of combinations(free, size)) {
        const mask = digits.reduce((sum, digit) => sum | bitOf(digit), 0)
        const holders = open.filter((cell) => (state.cands[cell]! & mask) !== 0)
        if (holders.length !== size) continue
        const eliminations = holders.flatMap((cell) =>
          digitsOf(state.cands[cell]! & ~mask).map((digit) => ({ cell, digit })),
        )
        if (eliminations.length > 0) {
          return { technique: 'hiddenSubset', placements: [], eliminations, region, pattern: holders, digits }
        }
      }
    }
  }
  return null
}

/** A digit in a cell that leads to a contradiction after the singles. The cell loses the digit. One step deep. */
const rawTrialAndError: Finder = (state) => {
  const open: number[] = []
  state.values.forEach((value, cell) => {
    if (value === 0) open.push(cell)
  })
  open.sort((a, b) => bitCount(state.cands[a]!) - bitCount(state.cands[b]!))
  for (const cell of open) {
    for (const digit of digitsOf(state.cands[cell]!)) {
      const trial = copyState(state)
      if (!(placeDigit(trial, cell, digit) && propagate(trial))) {
        return {
          technique: 'trialAndError',
          placements: [],
          eliminations: [{ cell, digit }],
          pattern: [cell],
          digits: [digit],
        }
      }
    }
  }
  return null
}

const byCell = (a: CellDigit, b: CellDigit) => a.cell - b.cell || a.digit - b.digit
const byNumber = (a: number, b: number) => a - b

function sortedCopy<T>(list: readonly T[], compare: (a: T, b: T) => number): T[] {
  const copy = [...list]
  copy.sort(compare)
  return copy
}

const tidy =
  (finder: Finder): Finder =>
  (state) => {
    const step = finder(state)
    if (step === null) return null
    return {
      ...step,
      placements: sortedCopy(step.placements, byCell),
      eliminations: sortedCopy(step.eliminations, byCell),
      pattern: sortedCopy(step.pattern, byNumber),
    }
  }

export const findNakedSingle: Finder = tidy(rawNakedSingle)
export const findHiddenSingle: Finder = tidy(rawHiddenSingle)
export const findSharedNeighbour: Finder = tidy(rawSharedNeighbour)
export const findNakedSubset: Finder = tidy(rawNakedSubset)
export const findHiddenSubset: Finder = tidy(rawHiddenSubset)
export const findTrialAndError: Finder = tidy(rawTrialAndError)

const FINDERS: Record<TechniqueId, Finder> = {
  nakedSingle: findNakedSingle,
  hiddenSingle: findHiddenSingle,
  sharedNeighbour: findSharedNeighbour,
  nakedSubset: findNakedSubset,
  hiddenSubset: findHiddenSubset,
  trialAndError: findTrialAndError,
}

/** The easiest step that the techniques find, or null. `skip` lists the techniques to leave out. */
export function nextStep(state: State, skip: readonly TechniqueId[] = []): Step | null {
  for (const technique of TECHNIQUE_ORDER) {
    if (skip.includes(technique)) continue
    const step = FINDERS[technique](state)
    if (step !== null) return step
  }
  return null
}

/** Applies the step in place. False on a contradiction, which only a wrong board gives. */
export function applyStep(state: State, step: Step): boolean {
  for (const { cell, digit } of step.eliminations) if (!eliminateDigit(state, cell, digit)) return false
  for (const { cell, digit } of step.placements) if (!placeDigit(state, cell, digit)) return false
  return true
}
