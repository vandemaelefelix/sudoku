/** How often the clock reports the elapsed time, in milliseconds. */
export const CLOCK_INTERVAL_MS = 1000

/** The most time that one clock report counts, in milliseconds. A suspended app must not add its sleep to the time. */
export const MAX_ELAPSED_MS = 2 * CLOCK_INTERVAL_MS

/** The keys in one row of the keypad. The largest region has 9 cells, so the keypad has at most two rows. */
export const KEYS_PER_ROW = 5

/** The points that the frame of the grid takes from the width and from the height of the board. */
export const FRAME_ALLOWANCE = 8
