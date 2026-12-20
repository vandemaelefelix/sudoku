/** The note places in a 3 x 3 set: 1 2 3 on top, 7 8 9 at the bottom. The notes layout is the same on every board size. */
export const NOTE_PLACES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

/** The font size of a scaled digit as a share of the cell side, for a role at the system scale. */
export const DIGIT_SCALE_SHARE = 0.6

/** Points between the cell edge and the badge labels. */
export const BADGE_INSET = 2

/** Milliseconds: the fade of a solution digit, and the delay for each diagonal so the solution sweeps in from the top left. */
export const SOLUTION_FADE_MS = 260
export const SOLUTION_STAGGER_MS = 18
export const SOLUTION_HIDE_MS = 140

/** Milliseconds: the fade of a digit that the player picks. */
export const PICK_FADE_MS = 200
