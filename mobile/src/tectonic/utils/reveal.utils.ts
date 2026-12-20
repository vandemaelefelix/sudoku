import type { SharedValue } from 'react-native-reanimated'
import type { MotionCurves } from '@/gameKit/utils/sweepTiming.types'

/**
 * How the scan transition reveals the correction board. Each member is a worklet that reads the transition clock, so the UI thread
 * animates the board without a render. Values are 0..1. still: the transition has no movement (the cross-fade), so a digit does not
 * rise. The correction screen has no reveal in the review: everything shows.
 */
export type Reveal = {
  /**
   * The shared values that the members below read. Reanimated re-runs an animated style only when a shared value in its closure
   * changes. It looks inside arrays and plain objects, not inside functions. So an animated style that calls a member needs
   * these two in the object, or it runs once and never again.
   */
  clock: SharedValue<number>
  resultsAt: SharedValue<number>
  still: boolean
  /** The maths of the bar and the panel. The shared motion hook of the correction screen reads it with clock and resultsAt. */
  curves: MotionCurves
  /** The opacity of the digit of a cell. The digits sweep in on a diagonal. */
  digitAt(row: number, col: number): number
  /** How far the walls and lines are drawn, from the top left corner. With still, the walls fade in instead. */
  wallsAt(): number
  /** The opacity of the region tints. They follow the walls. */
  tintAt(): number
  /** The opacity of the check rings of the cells. It follows the tints. */
  ringAt(): number
}

/** The curves of a screen without a transition. The shared motion hook never reads them without a clock. */
export const STILL_CURVES: MotionCurves = {
  titleAt: () => {
    'worklet'
    return 1
  },
  panelAt: () => {
    'worklet'
    return 1
  },
  shiftOf: () => {
    'worklet'
    return 0
  },
  resultsGateReached: () => {
    'worklet'
    return true
  },
}
