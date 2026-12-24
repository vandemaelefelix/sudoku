import type { Level } from '../common/level'
import type { Layout } from './layout'

/**
 * Identity of a puzzle is the seed, the size, the requested level and the maximum region size. `level` is the real
 * grade, which differs from `requested` after a miss (ADR-036).
 */
export type GeneratedPuzzle = {
  readonly seed: number
  readonly rows: number
  readonly cols: number
  readonly maxRegionSize: number
  readonly requested: Level
  readonly level: Level
  readonly layout: Layout
  readonly givens: readonly number[]
  readonly solution: readonly number[]
}

export type GenerateOptions = {
  /** The attempts for the requested level. The default is MAX_ATTEMPTS. At least 1. */
  readonly maxAttempts?: number
  /** The most cells in one region, from 4 to 9, and from 5 on a grid over 64 cells. Defaults to 5, or 6 when a side is over 12. */
  readonly maxRegionSize?: number
}
