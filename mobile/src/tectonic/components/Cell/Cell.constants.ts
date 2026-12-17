/** The share of the cell side that the digit height takes. The 11 x 9 grid has cells of about 35 pt. */
export const DIGIT_SHARE = 0.55

/** The note places in a 3 x 3 set: 1 2 3 on top, 7 8 9 at the bottom. A region has at most 9 cells, so 9 digits are enough. */
export const NOTE_PLACES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

/** The share of the cell side that a note digit takes. Three rows of notes then fit in the cell with its inset. */
export const NOTE_SHARE = 0.26
