/** Ms that the Tectonic read may take, from the tap to the result. It covers the model load, the photo and the scan. The scan budget is 8 s and one attempt can run past it. */
export const READ_TIMEOUT_MS = 40000

/** The size of the blank board that Fix by hand opens when the scan measured no walls. The correction screen has no size control yet. */
export const BLANK_ROWS = 8
export const BLANK_COLS = 7

/** The heights, in points, that the Tectonic correction screen reserves around its board: the two lines of help text, and the continue button. The transition ends on the board between them. */
export const HELP_HEIGHT = 36
export const BUTTON_HEIGHT = 54
