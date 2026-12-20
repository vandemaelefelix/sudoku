import { peersOf, regionSizeOf, type Layout } from './layout'

/**
 * The digits that can still go in each cell, from the board only. A cell with a digit has none.
 * A cell takes 1 up to the size of its region, less the digits of its region and of the cells
 * that touch it. The notes of the player are not an input.
 */
export function computeCandidates(
  layout: Layout,
  board: readonly number[],
  peers: readonly (readonly number[])[] = peersOf(layout),
): number[][] {
  const total = layout.rows * layout.cols
  if (board.length !== total) throw new RangeError(`A board has ${total} cells, not ${board.length}`)
  return board.map((digit, cell) => {
    if (digit !== 0) return []
    const taken = new Set(peers[cell]!.map((peer) => board[peer]!))
    const open: number[] = []
    for (let candidate = 1; candidate <= regionSizeOf(layout, cell); candidate++) {
      if (!taken.has(candidate)) open.push(candidate)
    }
    return open
  })
}
