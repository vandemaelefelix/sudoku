import { regionSizeOf, type Layout } from './layout'
import { applyStep, nextStep, propagate, type State, type TechniqueId } from './techniques'

/** The distance in cells, diagonals included, from the removed cell to the regions that the check reads. */
export const WINDOW_RADIUS = 4

/** The digits that the givens around the cell leave open, as a bit mask. */
function maskOf(
  layout: Layout,
  peers: readonly (readonly number[])[],
  givens: readonly number[],
  cell: number,
): number {
  let mask = (1 << regionSizeOf(layout, cell)) - 1
  for (const peer of peers[cell]!) if (givens[peer] !== 0) mask &= ~(1 << (givens[peer]! - 1))
  return mask
}

/**
 * The state of the regions near the target, with its own cell numbers. The givens outside the window still limit the
 * candidates. The open cells outside it do not, so the window only knows less than the board and stays sound.
 */
function windowState(
  layout: Layout,
  peers: readonly (readonly number[])[],
  givens: readonly number[],
  target: number,
): { state: State; local: number } {
  const { rows, cols } = layout
  const row = Math.floor(target / cols)
  const col = target % cols
  const ids = new Set<number>()
  for (let r = Math.max(0, row - WINDOW_RADIUS); r <= Math.min(rows - 1, row + WINDOW_RADIUS); r++) {
    for (let c = Math.max(0, col - WINDOW_RADIUS); c <= Math.min(cols - 1, col + WINDOW_RADIUS); c++) {
      ids.add(layout.regionOf[r * cols + c]!)
    }
  }
  const cells: number[] = []
  const regionOf: number[] = []
  const regions: number[][] = []
  const localOf = new Map<number, number>()
  for (const id of ids) {
    regions.push(
      layout.regions[id]!.map((cell) => {
        localOf.set(cell, cells.length)
        regionOf.push(regions.length)
        return cells.push(cell) - 1
      }),
    )
  }
  const state: State = {
    layout: { rows, cols, regionOf, regions },
    peers: cells.map((cell) => peers[cell]!.flatMap((peer) => localOf.get(peer) ?? [])),
    cands: cells.map((cell) => (givens[cell] !== 0 ? 1 << (givens[cell]! - 1) : maskOf(layout, peers, givens, cell))),
    values: cells.map((cell) => givens[cell]!),
  }
  return { state, local: localOf.get(target)! }
}

/**
 * True when the techniques, without those in `skip`, find the digit of the empty cell from the regions near it. The
 * givens must be a solvable puzzle with that one cell removed: then a true answer keeps the puzzle solvable.
 */
export function recoversCell(
  layout: Layout,
  peers: readonly (readonly number[])[],
  givens: readonly number[],
  target: number,
  skip: readonly TechniqueId[],
): boolean {
  const mask = maskOf(layout, peers, givens, target)
  // Most removals end here, and this saves building the window.
  if ((mask & (mask - 1)) === 0) return true
  const { state, local } = windowState(layout, peers, givens, target)
  for (;;) {
    if (!propagate(state)) return false
    if (state.values[local] !== 0) return true
    const step = nextStep(state, ['nakedSingle', 'hiddenSingle', ...skip])
    if (step === null || !applyStep(state, step)) return false
  }
}
