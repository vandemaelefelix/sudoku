import { peersOf, type Layout, type Puzzle } from './layout'

export type SolveResult = {
  /** The number of solutions found, at most the limit. */
  readonly count: number
  /** The first solution found. It is absent when count is 0. */
  readonly solution?: readonly number[]
}

/** The candidates are bit masks: bit d - 1 is set while the digit d is possible. */
type State = { cands: number[]; values: number[] }

const bitCount = (mask: number): number => {
  let count = 0
  for (let rest = mask; rest !== 0; rest &= rest - 1) count++
  return count
}

const lowestDigit = (mask: number): number => 32 - Math.clz32(mask & -mask)

/** False when the digit empties a peer or is not a candidate. */
function put(state: State, peers: readonly number[][], cell: number, digit: number): boolean {
  const bit = 1 << (digit - 1)
  if ((state.cands[cell]! & bit) === 0) return false
  state.values[cell] = digit
  state.cands[cell] = bit
  for (const peer of peers[cell]!) {
    const mask = state.cands[peer]!
    if ((mask & bit) === 0) continue
    if (mask === bit) return false
    state.cands[peer] = mask & ~bit
  }
  return true
}

/** Naked and hidden singles until nothing changes. False on a contradiction. */
function propagate(state: State, layout: Layout, peers: readonly number[][]): boolean {
  const { cands, values } = state
  let changed = true
  while (changed) {
    changed = false
    for (let cell = 0; cell < cands.length; cell++) {
      const mask = cands[cell]!
      if (values[cell] === 0 && mask !== 0 && (mask & (mask - 1)) === 0) {
        if (!put(state, peers, cell, lowestDigit(mask))) return false
        changed = true
      }
    }
    for (const cells of layout.regions) {
      let once = 0
      let twice = 0
      let placed = 0
      for (const cell of cells) {
        const digit = values[cell]!
        if (digit !== 0) placed |= 1 << (digit - 1)
        else {
          twice |= once & cands[cell]!
          once |= cands[cell]!
        }
      }
      if ((once | placed) !== (1 << cells.length) - 1) return false
      for (let singles = once & ~twice; singles !== 0; singles &= singles - 1) {
        const bit = singles & -singles
        const cell = cells.find((c) => values[c] === 0 && (cands[c]! & bit) !== 0)
        if (cell === undefined || !put(state, peers, cell, lowestDigit(bit))) return false
        changed = true
      }
    }
  }
  return true
}

/**
 * Counts the solutions of the puzzle, up to `limit` (1 or more, else a RangeError), and returns the first one. The default limit 2
 * tells a unique puzzle from one with several solutions. The search branches on the open cell with
 * the fewest candidates and tries the small digits first, as the Python solver does.
 */
export function solve(puzzle: Puzzle, limit = 2): SolveResult {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`The limit ${limit} is below 1`)
  const { layout, givens } = puzzle
  const peers = peersOf(layout)
  const root: State = {
    cands: layout.regionOf.map((id) => (1 << layout.regions[id]!.length) - 1),
    values: givens.map(() => 0),
  }
  for (let cell = 0; cell < givens.length; cell++) {
    const digit = givens[cell]!
    if (digit !== 0 && !put(root, peers, cell, digit)) return { count: 0 }
  }
  let count = 0
  let first: number[] | undefined
  const stack = [root]
  while (stack.length > 0 && count < limit) {
    const state = stack.pop()!
    if (!propagate(state, layout, peers)) continue
    let branch = -1
    let fewest = Infinity
    for (let cell = 0; cell < state.values.length; cell++) {
      if (state.values[cell] !== 0) continue
      const size = bitCount(state.cands[cell]!)
      if (size < fewest) [branch, fewest] = [cell, size]
    }
    if (branch === -1) {
      count++
      first ??= state.values
      continue
    }
    const digits: number[] = []
    for (let mask = state.cands[branch]!; mask !== 0; mask &= mask - 1) digits.push(lowestDigit(mask))
    // The last child pushed is explored first, so the small digits go last.
    for (let k = digits.length - 1; k >= 0; k--) {
      const child: State = { cands: [...state.cands], values: [...state.values] }
      if (put(child, peers, branch, digits[k]!)) stack.push(child)
    }
  }
  return first === undefined ? { count } : { count, solution: first }
}
