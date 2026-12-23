import { addFacts, derive, factOf, isOpen, pop, touchRegion, type Board } from './carverBoard'
import { bitCount } from './techniques'

// The rules of techniques.ts, without trial and error. Each one records its premises.

function nakedSingle(board: Board, cell: number): void {
  const { cands, peers } = board
  const bit = cands[cell]!
  if (isOpen(bit)) return
  const conclusions: number[] = []
  for (const peer of peers[cell]!) if ((cands[peer]! & bit) !== 0) conclusions.push(factOf(peer, bit))
  if (conclusions.length === 0) return
  const premises: number[] = []
  addFacts(board, cell, premises)
  derive(board, { premises, conclusions })
}

function hiddenSingles(board: Board, region: number): void {
  const { cands } = board
  const cells = board.layout.regions[region]!
  let once = 0
  let twice = 0
  for (const cell of cells) {
    twice |= once & cands[cell]!
    once |= cands[cell]!
  }
  for (let singles = once & ~twice; singles !== 0; singles &= singles - 1) {
    const bit = singles & -singles
    const cell = cells.find((c) => (cands[c]! & bit) !== 0)
    if (cell === undefined || cands[cell] === bit) continue
    const premises = cells.filter((other) => other !== cell).map((other) => factOf(other, bit))
    const conclusions: number[] = []
    addFacts(board, cell, conclusions, cands[cell]! & ~bit)
    derive(board, { premises, conclusions })
  }
}

/** Naked and hidden singles until the queues are empty. True as soon as the target has one digit left. */
export function runSingles(board: Board, target: number): boolean {
  for (;;) {
    if (!isOpen(board.cands[target]!)) return true
    const cell = pop(board.nakedCells)
    if (cell !== undefined) {
      nakedSingle(board, cell)
      continue
    }
    const region = pop(board.hiddenRegions)
    if (region === undefined) return false
    hiddenSingles(board, region)
  }
}

function sharedNeighbour(board: Board, region: number): boolean {
  const { cands, peers } = board
  const cells = board.layout.regions[region]!
  let free = 0
  for (const cell of cells) if (isOpen(cands[cell]!)) free |= cands[cell]!
  let found = false
  for (; free !== 0; free &= free - 1) {
    const bit = free & -free
    const holders = cells.filter((cell) => (cands[cell]! & bit) !== 0)
    if (holders.length < 2) continue
    const conclusions = peers[holders[0]!]!.filter(
      (other) => (cands[other]! & bit) !== 0 && holders.every((holder) => peers[holder]!.includes(other)),
    ).map((other) => factOf(other, bit))
    if (conclusions.length === 0) continue
    const premises = cells.filter((cell) => (cands[cell]! & bit) === 0).map((cell) => factOf(cell, bit))
    derive(board, { premises, conclusions })
    found = true
  }
  return found
}

/** Calls `visit` with each set of two or three items, until it returns true. */
function someSet<T>(items: readonly T[], visit: (set: readonly T[]) => boolean): boolean {
  for (let a = 0; a < items.length; a++) {
    for (let b = a + 1; b < items.length; b++) {
      if (visit([items[a]!, items[b]!])) return true
      for (let c = b + 1; c < items.length; c++) if (visit([items[a]!, items[b]!, items[c]!])) return true
    }
  }
  return false
}

/** Naked or hidden subsets. It stops at the first one that rules out a digit. */
function subset(board: Board, region: number): boolean {
  const { cands, full } = board
  const cells = board.layout.regions[region]!
  const open = cells.filter((cell) => isOpen(cands[cell]!))
  if (open.length < 3) return false

  const naked = someSet(open, (set) => {
    if (open.length <= set.length) return false
    const union = set.reduce((mask, cell) => mask | cands[cell]!, 0)
    if (bitCount(union) !== set.length) return false
    const conclusions: number[] = []
    for (const cell of open) if (!set.includes(cell)) addFacts(board, cell, conclusions, cands[cell]! & union)
    if (conclusions.length === 0) return false
    const premises: number[] = []
    for (const cell of set) addFacts(board, cell, premises)
    derive(board, { premises, conclusions })
    return true
  })
  if (naked) return true

  const digitBits: number[] = []
  for (let free = open.reduce((mask, cell) => mask | cands[cell]!, 0); free !== 0; free &= free - 1) {
    digitBits.push(free & -free)
  }
  return someSet(digitBits, (set) => {
    if (open.length <= set.length) return false
    const mask = set.reduce((sum, bit) => sum | bit, 0)
    const holders = open.filter((cell) => (cands[cell]! & mask) !== 0)
    if (holders.length !== set.length) return false
    const conclusions: number[] = []
    for (const cell of holders) addFacts(board, cell, conclusions, cands[cell]! & ~mask)
    if (conclusions.length === 0) return false
    const premises: number[] = []
    for (const cell of cells) if (!holders.includes(cell)) addFacts(board, cell, premises, mask & full[cell]!)
    derive(board, { premises, conclusions })
    return true
  })
}

/** True when a queued region gives a shared neighbour. */
export function runSharedNeighbours(board: Board): boolean {
  for (let region = pop(board.sharedRegions); region !== undefined; region = pop(board.sharedRegions)) {
    if (sharedNeighbour(board, region)) return true
  }
  return false
}

/** True when a queued region gives a subset. */
export function runSubsets(board: Board): boolean {
  for (let region = pop(board.subsetRegions); region !== undefined; region = pop(board.subsetRegions)) {
    if (subset(board, region)) {
      // The region can hold one more subset.
      touchRegion(board, region)
      return true
    }
  }
  return false
}
