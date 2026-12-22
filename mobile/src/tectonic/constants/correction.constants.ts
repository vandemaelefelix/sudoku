/** The tint of a cell that draws none: the correction board draws the tints in a layer under the walls. */
export const NO_TINT = -1

/** The width of the touch target of an edge between two cells, in points. The target stops this far short of the corners, so the cells keep their corners. */
export const EDGE_HIT = 16

/** The target is at most this share of a cell wide. On a 20 x 20 board a cell is about 17 points, and the middle of the cell stays free for a tap. */
export const EDGE_HIT_SHARE = 0.4

/** The keys of the pad in one row. The pad has the digits 1 to 9 and Empty: two rows of 5. */
export const PAD_KEYS_PER_ROW = 5

/** The dev menu marks an edge below this confidence (0..1) in the warning colour. */
export const LOW_EDGE_CONFIDENCE = 0.5
