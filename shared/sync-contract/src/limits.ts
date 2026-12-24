export const HISTORY_ENTRY_VERSION = 1
export const MAX_ENTRIES_PER_SYNC = 100
export const MAX_CHANGES_PER_SYNC = 500
/** Characters. The app stores the cursor and never reads it (ADR-028). */
export const MAX_CURSOR_LENGTH = 1024
/** The generator accepts a seed from 0 to 0xffffffff (ADR-011). */
export const MAX_SEED = 0xffffffff
/** The most rows or columns of a grid. Sudoku is 9 and the largest custom Tectonic size is 50 (ADR-036). */
export const MAX_GRID_SIDE = 50
/** Characters. */
export const MAX_ERROR_MESSAGE_LENGTH = 500
