import { addFacts, bitOfFact, cellOfFact, derive, factOf, isOpen, type Board } from './carverBoard'
import { MAX_REGION_SIZE } from './layout'

/** Why a trial ruled out a fact. */
type Cause =
  | { readonly kind: 'assumption' }
  | { readonly kind: 'nakedSingle'; readonly cell: number }
  | { readonly kind: 'hiddenSingle'; readonly region: number; readonly cell: number; readonly bit: number }

/** A trial without a contradiction. It stays true until a cell that it changed, or a neighbour, changes. */
type FailedTrial = { readonly at: number; readonly cells: readonly number[] }

export type Trials = {
  readonly failed: (FailedTrial | undefined)[]
}

export const createTrials = (cells: number): Trials => ({ failed: Array.from({ length: cells * MAX_REGION_SIZE }) })

/**
 * Puts the digit in the cell and runs the singles. A contradiction rules the digit out. The premises are the facts
 * that the contradiction rests on, so a later removal retracts the step only when it must.
 */
function trial(board: Board, trials: Trials, start: number, startBit: number): boolean {
  const { cands, peers, changedAt } = board
  const { regions, regionOf } = board.layout
  const conclusion = factOf(start, startBit)
  const before = trials.failed[conclusion]
  if (before !== undefined && before.cells.every((cell) => changedAt[cell]! <= before.at)) return false

  const causes = new Map<number, Cause>()
  const changed = new Set<number>()
  const cellQueue: number[] = []
  const regionQueue: number[] = []
  const rule = (cell: number, bits: number, cause: Cause): void => {
    for (let rest = bits; rest !== 0; rest &= rest - 1) causes.set(factOf(cell, rest & -rest), cause)
    cands[cell]! &= ~bits
    changed.add(cell)
    cellQueue.push(cell)
    regionQueue.push(regionOf[cell]!)
  }

  /** The facts that empty a cell or leave a digit of a region without a cell. */
  const propagate = (): number[] | undefined => {
    rule(start, cands[start]! & ~startBit, { kind: 'assumption' })
    for (;;) {
      const cell = cellQueue.pop()
      if (cell !== undefined) {
        const bit = cands[cell]!
        if (isOpen(bit)) continue
        for (const peer of peers[cell]!) {
          if ((cands[peer]! & bit) === 0) continue
          rule(peer, bit, { kind: 'nakedSingle', cell })
          if (cands[peer] === 0) {
            const empty: number[] = []
            addFacts(board, peer, empty)
            return empty
          }
        }
        continue
      }
      const region = regionQueue.pop()
      if (region === undefined) return undefined
      const cells = regions[region]!
      let once = 0
      let twice = 0
      for (const member of cells) {
        twice |= once & cands[member]!
        once |= cands[member]!
      }
      const missing = ((1 << cells.length) - 1) & ~once
      if (missing !== 0) return cells.map((member) => factOf(member, missing & -missing))
      for (let singles = once & ~twice; singles !== 0; singles &= singles - 1) {
        const bit = singles & -singles
        const holder = cells.find((member) => (cands[member]! & bit) !== 0)
        if (holder !== undefined && cands[holder] !== bit) {
          rule(holder, cands[holder]! & ~bit, { kind: 'hiddenSingle', region, cell: holder, bit })
        }
      }
    }
  }

  /** Follows the causes back to the facts that held before the trial. */
  const trace = (contradiction: number[]): number[] => {
    const premises: number[] = []
    const seen = new Set<number>()
    const todo = contradiction
    for (let fact = todo.pop(); fact !== undefined; fact = todo.pop()) {
      if (seen.has(fact)) continue
      seen.add(fact)
      // The assumption itself explains every fact of the start cell.
      if (cellOfFact(fact) === start) continue
      const cause = causes.get(fact)
      if (cause === undefined) premises.push(fact)
      else if (cause.kind === 'nakedSingle') {
        // The start cell is single by assumption, so it needs no premise.
        if (cause.cell !== start) addFacts(board, cause.cell, todo, board.full[cause.cell]! & ~bitOfFact(fact))
      } else if (cause.kind === 'hiddenSingle') {
        for (const other of regions[cause.region]!) if (other !== cause.cell) todo.push(factOf(other, cause.bit))
      }
    }
    return premises
  }

  const contradiction = propagate()
  // The trace reads the candidates of the trial, so it comes before the undo.
  const premises = contradiction === undefined ? undefined : trace(contradiction)
  for (const fact of causes.keys()) cands[cellOfFact(fact)]! |= bitOfFact(fact)
  if (premises === undefined) {
    trials.failed[conclusion] = { at: board.clock, cells: [...changed] }
    return false
  }
  derive(board, { premises, conclusions: [conclusion] })
  return true
}

/** True when a digit of one of the cells leads to a contradiction. */
export function runTrials(board: Board, trials: Trials, cells: readonly number[]): boolean {
  for (const cell of cells) {
    const mask = board.cands[cell]!
    if (!isOpen(mask)) continue
    for (let rest = mask; rest !== 0; rest &= rest - 1) {
      if (trial(board, trials, cell, rest & -rest)) return true
    }
  }
  return false
}
