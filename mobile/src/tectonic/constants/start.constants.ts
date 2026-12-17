import type { Level } from '@sudoku/core'

/** The seeds that the app draws, so the puzzle number stays short. generate() accepts up to 0xffffffff. */
export const SEED_COUNT = 1_000_000

/** The size and level of a new game until the size picker exists. */
export const DEFAULT_START: { rows: number; cols: number; level: Level } = { rows: 5, cols: 4, level: 'easy' }
