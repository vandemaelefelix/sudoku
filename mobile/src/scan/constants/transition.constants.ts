export const TRANSITION_END = 1.5

export const REDUCED_END = 0.3

/** The clock waits here until the photo is a Skia image. */
export const GATE_PHOTO = 0.05

/** The clock waits here until `recognise()` returns. */
export const GATE_RESULTS = 0.7

/** Seconds that the Tectonic digits wait after the start of the sweep: the walls draw and the tints fade in first. */
export const TECTONIC_DIGIT_DELAY = 0.5

/** Seconds the results gate may hold before a shimmer sweeps over the grid. */
export const SHIMMER_DELAY = 0.15

/** Seconds that one sweep of the shimmer takes, from one corner of the grid to the other. */
export const SHIMMER_PERIOD = 1.1

/** Seconds the shimmer needs to fade in when the wait starts, and to fade out when the results gate opens. */
export const SHIMMER_FADE = 0.2

/** The opacity of the brightest point of the shimmer band, as a fraction of the accent colour. */
export const SHIMMER_PEAK = 0.14

/** The width of the shimmer band, as a fraction of the diagonal of the grid. */
export const SHIMMER_WIDTH = 0.55

/** Seconds. A stall of the UI thread must not skip a part of the transition. */
export const MAX_CLOCK_STEP = 0.05
