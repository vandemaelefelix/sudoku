import type { GridVerdict } from '../common/verify'
import type { Puzzle } from './layout'
import { findConflicts } from './rules'
import { solve } from './solver'

export type { GridVerdict }

/**
 * Judges a full Tectonic grid. The printed digits (givens) are trusted and the handwritten digits (entries) are judged.
 * A grid that follows every rule is solved, whatever the givens are. Throws a RangeError for entries of the wrong length
 * or when a cell holds neither a given nor an entry.
 */
export function verifyTectonic(puzzle: Puzzle, entries: readonly number[]): GridVerdict {
  const { layout, givens } = puzzle
  const total = layout.rows * layout.cols
  if (entries.length !== total) throw new RangeError(`The entries have ${entries.length} cells, not ${total}`)
  const grid = Array.from({ length: total }, (_, cell) => givens[cell] || entries[cell] || 0)
  const empty = grid.indexOf(0)
  if (empty !== -1) throw new RangeError(`Cell ${empty} is empty`)

  const conflicts = findConflicts(layout, grid)
  if (conflicts.length === 0) return { status: 'solved' }

  const solved = solve(puzzle)
  if (solved.count !== 1 || solved.solution === undefined) {
    const marked = new Set(conflicts.flatMap((conflict) => conflict.cells))
    const cells = Array.from({ length: total }, (_, cell) => cell).filter((cell) => marked.has(cell))
    return { status: 'clash', cells }
  }
  const hints: Record<number, number> = {}
  solved.solution.forEach((digit, cell) => {
    if (grid[cell] !== digit) hints[cell] = digit
  })
  return { status: 'wrong', hints }
}
