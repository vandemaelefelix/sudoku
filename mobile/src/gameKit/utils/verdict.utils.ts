import type { GridVerdict } from '@sudoku/core'

/** The cells that the verdict marks: the wrong entries of the unique solution, or the cells that break a rule. */
export function markedCells(verdict: GridVerdict | null): ReadonlySet<number> {
  if (verdict?.status === 'wrong') return new Set(Object.keys(verdict.hints).map(Number))
  if (verdict?.status === 'clash') return new Set(verdict.cells)
  return new Set()
}
