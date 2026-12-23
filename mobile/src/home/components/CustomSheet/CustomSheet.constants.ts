/** Fixed square box side for the draggable Custom grid, in points. */
export const GRID_BOX_SIZE = 180

/** Touch target size for the bottom-right resize handle, in points. */
export const HANDLE_TOUCH_SIZE = 44

/** Visual dot size of the bottom-right resize handle, in points. */
export const HANDLE_DOT_SIZE = 16

/**
 * Snake layout of the 9-cell region shape so every prefix 1..n is one connected region.
 * Row 0: 1 2 3, Row 1: 6 5 4, Row 2: 7 8 9.
 */
export const REGION_SHAPE_ROWS: readonly (readonly number[])[] = [
  [1, 2, 3],
  [6, 5, 4],
  [7, 8, 9],
]

/** Relative heights (fractions of the bar track) for Easy, Medium, Hard, Expert. */
export const DIFFICULTY_BAR_HEIGHTS = {
  easy: 0.25,
  medium: 0.5,
  hard: 0.75,
  expert: 1,
} as const
