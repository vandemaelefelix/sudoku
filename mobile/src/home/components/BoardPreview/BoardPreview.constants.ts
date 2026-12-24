/** Times are in milliseconds. */

/** The pause before the areas appear: after the sheet rises, after a step, during a held drag and after a release. */
export const OPEN_DELAY_MS = 350
export const STEP_DELAY_MS = 450
export const HOLD_DELAY_MS = 500
export const RELEASE_DELAY_MS = 80

/** The fade out of the areas when the size changes, and of the old walls when new areas replace them. */
export const AREAS_OFF_MS = 160
export const OLD_WALLS_MS = 180
/** The fade in of a new background cell. It starts at NEW_CELL_ALPHA, so the grid never shows a hole. */
export const NEW_CELL_MS = 80
export const NEW_CELL_ALPHA = 0.6
/** The move of the board to a new cell side. */
export const CELL_MOVE_MS = 100
/** The plain cross-fade of Reduce Motion. */
export const CALM_FADE_MS = 200

/** The widest box of the preview, and its share of the window height, so the sheet keeps room for the controls. */
export const BOX_MAX_SIDE = 350
export const BOX_HEIGHT_SHARE = 0.36

export const HANDLE_TOUCH_SIZE = 44
export const HANDLE_MARK_SIZE = 16

/** A wall is this share of a small cell, so the walls of a large grid do not fill its cells. */
export const WALL_SHARE = 0.14

/**
 * The steps of the exact tint search. The offered sizes finish far below the default of core, but a random example
 * layout can rarely run all of it: seconds on Hermes. An example may show two touching areas in one tint.
 */
export const TINT_SEARCH_STEPS = 2000
