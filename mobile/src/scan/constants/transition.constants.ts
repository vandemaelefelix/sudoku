export const TRANSITION_END = 1.5

export const REDUCED_END = 0.3

/** The clock waits here until the photo is a Skia image. */
export const GATE_PHOTO = 0.05

/** The clock waits here until `recognise()` returns. */
export const GATE_RESULTS = 0.7

/** Seconds that the Tectonic digits wait after the start of the sweep: the walls draw and the tints fade in first. */
export const TECTONIC_DIGIT_DELAY = 0.5

export { SHIMMER_DELAY, SHIMMER_FADE, SHIMMER_PEAK, SHIMMER_PERIOD, SHIMMER_WIDTH } from '@/constants/shimmer.constants'

/** Seconds. A stall of the UI thread must not skip a part of the transition. */
export const MAX_CLOCK_STEP = 0.05
