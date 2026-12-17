/** Ms that the Tectonic read may take, from the tap to the result. It covers the model load, the photo and the scan. The scan budget is 20 s and one attempt can run past it. */
export const READ_TIMEOUT_MS = 40000

/** The size of the blank board that Fix by hand opens when the scan measured no walls. The correction screen has no size control yet. */
export const BLANK_ROWS = 8
export const BLANK_COLS = 7
