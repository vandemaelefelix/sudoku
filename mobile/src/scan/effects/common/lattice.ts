/**
 * The grid of lines that the effects draw on. rows, cols: the cells in each direction. box: the cells between two thick box lines, 0 for none.
 * A sudoku has 9 × 9 cells and a box of 3. A Tectonic board has no box lines: its thick lines are the region walls, which the scan reads later.
 */
export type EffectLattice = { rows: number; cols: number; box: number }

export const SUDOKU_LATTICE: EffectLattice = { rows: 9, cols: 9, box: 3 }

export function plainLattice(rows: number, cols: number): EffectLattice {
  'worklet'
  return { rows, cols, box: 0 }
}

/** The crossings of the lines, outer ones included. */
export function crossingCount(lattice: EffectLattice): number {
  'worklet'
  return (lattice.rows + 1) * (lattice.cols + 1)
}
