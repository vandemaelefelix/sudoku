/** Milliseconds and points of the panel swap: the new content fades in and drifts up SWAP_RISE. A small rise keeps it calm. */
export const SWAP_MS = 240
export const SWAP_RISE = 4

/** Milliseconds the old content takes to fade out. The new content starts after it, so the two never overlap. */
export const SWAP_OUT_MS = 120
export const SWAP_DELAY_MS = SWAP_OUT_MS

/** Milliseconds by which the buttons follow the rest of the new content. The buttons only fade: they do not rise. */
export const SWAP_STAGGER_MS = 40
