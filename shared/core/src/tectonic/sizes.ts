import type { Level } from '../common/level'

export type TectonicSize = {
  readonly rows: number
  readonly cols: number
  /** The levels that the app offers at this size. A level is on only where the phone times pass (ADR-038). */
  readonly levels: readonly Level[]
}

/** The sizes (rows by columns) and their allowed levels. The size picker of the app reads this table. */
export const TECTONIC_SIZES: readonly TectonicSize[] = [
  { rows: 5, cols: 4, levels: ['easy', 'medium', 'hard', 'expert'] },
  { rows: 8, cols: 7, levels: ['easy', 'medium', 'hard', 'expert'] },
  { rows: 11, cols: 9, levels: ['easy', 'medium', 'hard', 'expert'] },
]

/** The maximum region size of every preset game (Small, Medium, Large). */
export const TECTONIC_PRESET_MAX_REGION_SIZE = 5

/** The smallest maximum region size of any grid. A large grid starts higher: see smallestMaxRegionSize. */
export const MIN_MAX_REGION_SIZE = 4

/**
 * The most cells of a grid that can have a maximum region size of 4. The limit dates from the TypeScript generator,
 * which could block the app for minutes on a larger grid (ADR-036). The Rust generator keeps it. Nobody measured the
 * Rust generator on a larger grid.
 */
const REGION_SIZE_4_MAX_CELLS = 64

/** The smallest maximum region size that the generator accepts for this grid: 4, or 5 over 64 cells. */
export function smallestMaxRegionSize(rows: number, cols: number): number {
  return rows * cols <= REGION_SIZE_4_MAX_CELLS ? MIN_MAX_REGION_SIZE : MIN_MAX_REGION_SIZE + 1
}

/** The generator default maximum region size: 5, or 6 when a side is over 12. */
export function defaultMaxRegionSize(rows: number, cols: number): number {
  return rows > 12 || cols > 12 ? 6 : 5
}

export function isAllowedPair(rows: number, cols: number, level: Level): boolean {
  return TECTONIC_SIZES.some((size) => size.rows === rows && size.cols === cols && size.levels.includes(level))
}

/**
 * True when a generated Tectonic game is a preset game: rows, cols and maximum region size match Small, Medium or Large
 * (maximum 5), and the real level is offered for that size. The settings decide, not the button (ADR-036).
 */
export function isPresetGame(
  rows: number,
  cols: number,
  level: Level,
  maxRegionSize = defaultMaxRegionSize(rows, cols),
): boolean {
  return maxRegionSize === TECTONIC_PRESET_MAX_REGION_SIZE && isAllowedPair(rows, cols, level)
}
