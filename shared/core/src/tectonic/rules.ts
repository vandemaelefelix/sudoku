import { regionSizeOf, touching, type Layout } from './layout'

/** `cells` holds the cells in conflict. `digit` is the repeated or rejected digit. */
export type Conflict = {
  readonly kind: 'outOfRange' | 'regionDuplicate' | 'touching'
  readonly cells: readonly number[]
  readonly digit: number
}

/**
 * Lists every broken rule on a board of the layout. 0 marks an empty cell. A digit above the size
 * of its region is `outOfRange` and takes no part in the other conflicts. Two equal digits in one
 * region are one `regionDuplicate`, not a `touching` pair. Throws a RangeError for a board of the wrong length.
 */
export function findConflicts(
  layout: Layout,
  board: readonly number[],
  near: readonly (readonly number[])[] = touching(layout.rows, layout.cols),
): Conflict[] {
  const total = layout.rows * layout.cols
  if (board.length !== total) throw new RangeError(`A board has ${total} cells, not ${board.length}`)
  const conflicts: Conflict[] = []
  const valid = Array.from({ length: total }, () => 0)
  board.forEach((digit, cell) => {
    if (digit === 0) return
    if (Number.isInteger(digit) && digit >= 1 && digit <= regionSizeOf(layout, cell)) valid[cell] = digit
    else conflicts.push({ kind: 'outOfRange', cells: [cell], digit })
  })
  for (const cells of layout.regions) {
    const byDigit = new Map<number, number[]>()
    for (const cell of cells) {
      const digit = valid[cell]!
      if (digit !== 0) byDigit.set(digit, [...(byDigit.get(digit) ?? []), cell])
    }
    for (const [digit, same] of byDigit) {
      if (same.length > 1) conflicts.push({ kind: 'regionDuplicate', cells: same, digit })
    }
  }
  valid.forEach((digit, cell) => {
    if (digit === 0) return
    for (const other of near[cell]!) {
      if (other > cell && valid[other] === digit && layout.regionOf[other] !== layout.regionOf[cell]) {
        conflicts.push({ kind: 'touching', cells: [cell, other], digit })
      }
    }
  })
  return conflicts
}

/** True when the board is full and breaks no rule. */
export function isComplete(layout: Layout, board: readonly number[]): boolean {
  if (board.length !== layout.rows * layout.cols) return false
  return board.every((digit) => digit !== 0) && findConflicts(layout, board).length === 0
}
