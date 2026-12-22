import type { SharedValue } from 'react-native-reanimated'

/**
 * What a cell, a ring or the panel of the correction screen follows. Without a clock, everything shows (the review phase).
 * crossFade: the transition has no movement, so the layers fade (the cross-fade path of the scan pipeline concept).
 */
export type SweepTiming = {
  clock?: SharedValue<number> | undefined
  resultsAt?: SharedValue<number> | undefined
  crossFade: boolean
}

/**
 * The curves that move the bar and the panel of the correction screen. Each one is a worklet of the clock t. shift: the seconds
 * by which the arrival of the results moves the end of the transition. The scan transition owns the maths (`SCAN_CURVES`).
 */
export type MotionCurves = {
  titleAt(t: number, crossFade: boolean, shift: number): number
  panelAt(t: number, crossFade: boolean, shift: number): number
  shiftOf(t: number, resultsAt: SharedValue<number> | undefined, crossFade: boolean): number
  resultsGateReached(clockValue: number | undefined, crossFade: boolean): boolean
}
