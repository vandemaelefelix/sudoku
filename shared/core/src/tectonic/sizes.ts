import type { Level } from '../common/level'

export type TectonicSize = {
  readonly rows: number
  readonly cols: number
  /** The levels that the app offers at this size. Hard stays off until it is proven (ADR-036). */
  readonly levels: readonly Level[]
}

/** The sizes (rows by columns) and their allowed levels. The size picker of the app reads this table. */
export const TECTONIC_SIZES: readonly TectonicSize[] = [
  { rows: 5, cols: 4, levels: ['easy', 'medium'] },
  { rows: 8, cols: 7, levels: ['easy', 'medium', 'expert'] },
  { rows: 11, cols: 9, levels: ['easy', 'medium', 'expert'] },
]

export function isAllowedPair(rows: number, cols: number, level: Level): boolean {
  return TECTONIC_SIZES.some((size) => size.rows === rows && size.cols === cols && size.levels.includes(level))
}
