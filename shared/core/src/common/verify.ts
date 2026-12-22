/**
 * wrong: the givens have one solution, and these entries differ from it. hints: cell index to solution digit.
 * clash: the givens cannot judge the grid, so these cells break a rule.
 */
export type GridVerdict =
  | { status: 'solved' }
  | { status: 'wrong'; hints: Readonly<Record<number, number>> }
  | { status: 'clash'; cells: readonly number[] }
