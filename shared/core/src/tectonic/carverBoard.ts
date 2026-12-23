import { MAX_REGION_SIZE, peersOf, type Layout } from './layout'

// A fact says that one digit is ruled out in one cell. Its number is cell * MAX_REGION_SIZE + digit - 1.
export const factOf = (cell: number, bit: number): number => cell * MAX_REGION_SIZE + 31 - Math.clz32(bit)
export const cellOfFact = (fact: number): number => Math.floor(fact / MAX_REGION_SIZE)
export const bitOfFact = (fact: number): number => 1 << (fact % MAX_REGION_SIZE)

export const isOpen = (mask: number): boolean => (mask & (mask - 1)) !== 0

/** One deduction: the conclusions hold as long as all premises hold. Both are fact numbers. */
export type Step = { readonly premises: readonly number[]; readonly conclusions: readonly number[] }

/** Cells or regions that a rule must look at again. Each one is in the queue at most once. */
export type Queue = { readonly items: number[]; readonly queued: Uint8Array }

export type Board = {
  readonly layout: Layout
  readonly peers: readonly (readonly number[])[]
  readonly solution: readonly number[]
  /** All digits of a cell, as a bit mask. */
  readonly full: readonly number[]
  /** The digits that are still possible in each cell. */
  readonly cands: number[]
  /** The step that rules out each fact. Its premises never depend on the fact itself. */
  readonly reason: (Step | undefined)[]
  /** The steps that use each fact as a premise. */
  readonly dependents: Step[][]
  readonly nakedCells: Queue
  readonly hiddenRegions: Queue
  readonly sharedRegions: Queue
  readonly subsetRegions: Queue
  /** The clock value of the last change in or next to each cell. Trial and error uses it to skip old trials. */
  readonly changedAt: number[]
  clock: number
}

const queue = (length: number): Queue => ({ items: [], queued: new Uint8Array(length) })

function push({ items, queued }: Queue, item: number): void {
  if (queued[item] === 0) {
    queued[item] = 1
    items.push(item)
  }
}

export function pop({ items, queued }: Queue): number | undefined {
  const item = items.pop()
  if (item !== undefined) queued[item] = 0
  return item
}

export function touchRegion(board: Board, region: number): void {
  push(board.hiddenRegions, region)
  push(board.sharedRegions, region)
  push(board.subsetRegions, region)
}

export function touchCell(board: Board, cell: number): void {
  push(board.nakedCells, cell)
  touchRegion(board, board.layout.regionOf[cell]!)
}

export function markChanged(board: Board, cell: number): void {
  const now = ++board.clock
  board.changedAt[cell] = now
  for (const peer of board.peers[cell]!) board.changedAt[peer] = now
}

/** Appends the facts of the cell for the digits of the mask. The default mask is every digit that is ruled out. */
export function addFacts(
  board: Board,
  cell: number,
  out: number[],
  mask: number = board.full[cell]! & ~board.cands[cell]!,
): void {
  for (let rest = mask; rest !== 0; rest &= rest - 1) out.push(factOf(cell, rest & -rest))
}

/** Rules out the conclusions, which must still be possible, and records why. */
export function derive(board: Board, step: Step): void {
  for (const fact of step.conclusions) {
    const cell = cellOfFact(fact)
    board.cands[cell]! &= ~bitOfFact(fact)
    board.reason[fact] = step
    touchCell(board, cell)
    markChanged(board, cell)
  }
  for (const fact of step.premises) board.dependents[fact]!.push(step)
}

/** Makes the solution digit of the cell a given: every other digit is ruled out without a premise. */
export function setGiven(board: Board, cell: number): void {
  const conclusions: number[] = []
  addFacts(board, cell, conclusions, board.full[cell]! & ~(1 << (board.solution[cell]! - 1)))
  const step: Step = { premises: [], conclusions }
  for (const fact of conclusions) board.reason[fact] = step
}

/** The board with every cell as a given. */
export function createBoard(layout: Layout, solution: readonly number[]): Board {
  const cells = solution.length
  const regions = layout.regions.length
  const board: Board = {
    layout,
    peers: peersOf(layout),
    solution,
    full: layout.regionOf.map((id) => (1 << layout.regions[id]!.length) - 1),
    cands: solution.map((digit) => 1 << (digit - 1)),
    reason: Array.from({ length: cells * MAX_REGION_SIZE }),
    dependents: Array.from({ length: cells * MAX_REGION_SIZE }, () => []),
    nakedCells: queue(cells),
    hiddenRegions: queue(regions),
    sharedRegions: queue(regions),
    subsetRegions: queue(regions),
    changedAt: Array.from({ length: cells }, () => 0),
    clock: 0,
  }
  for (let cell = 0; cell < cells; cell++) setGiven(board, cell)
  return board
}
