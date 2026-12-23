/** Points: the height of a key of the digit pad, and the gap between keys and between rows. */
export const KEY_HEIGHT = 50
export const PAD_GAP = 8
/** Points: the place under the keys for the Given and Mine control: the touch target and its frame. */
export const KIND_HEIGHT = 48

/** Five keys per row: 1 to 5, then 6 to 9 and Empty. 0 is Empty. */
export const PAD_ROWS = [
  [1, 2, 3, 4, 5],
  [6, 7, 8, 9, 0],
] as const

/** Points: the height of the pad. A check card with other answers takes the same height, so the panel does not move. */
export const PAD_HEIGHT = PAD_ROWS.length * KEY_HEIGHT + (PAD_ROWS.length - 1) * PAD_GAP
export const PAD_WITH_KIND_HEIGHT = PAD_HEIGHT + PAD_GAP + KIND_HEIGHT
