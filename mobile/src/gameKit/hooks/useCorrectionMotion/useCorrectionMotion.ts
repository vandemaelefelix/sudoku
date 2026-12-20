import {
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import type { MotionCurves, SweepTiming } from '@/gameKit/utils/sweepTiming.types'
import { easeOut } from '@/utils/motion.utils'
import { FAILURE_SLIDE_MS, PANEL_HIDDEN } from './useCorrectionMotion.constants'

/**
 * The animated styles that the transition drives, and motion: the state changes of the panel may play their swap. motion is false
 * in the cross-fade and with Reduce Motion. Without a clock (the review) every layer shows.
 * panelHeight: points, for the slide from off screen. curves: the maths of the slide and the fade.
 */
export function useCorrectionMotion({
  timing,
  failed,
  panelHeight,
  curves,
}: {
  timing: SweepTiming
  failed: boolean
  panelHeight: number
  curves: MotionCurves
}) {
  const { clock, resultsAt, crossFade } = timing
  // Each curve is a worklet of its own, so the styles capture it like an imported function.
  const { titleAt, panelAt, shiftOf, resultsGateReached } = curves
  const systemReduceMotion = useReducedMotion()
  const motion = !(crossFade || systemReduceMotion)

  const titleStyle = useAnimatedStyle(() => ({ opacity: clock ? titleAt(clock.value, crossFade, 0) : 1 }))
  // A failure keeps the results gate closed, so the clock never reaches the panel ramp. The failure panel slides in on its own
  // timing instead, from the moment the clock reaches the results gate (any held clock in the cross-fade).
  const failureSlide = useSharedValue(0)
  useAnimatedReaction(
    () => failed && resultsGateReached(clock?.value, crossFade),
    (go, previous) => {
      if (go === previous) return
      failureSlide.set(go ? withTiming(1, { duration: FAILURE_SLIDE_MS, easing: easeOut }) : 0)
    },
  )
  const panelStyle = useAnimatedStyle(() => {
    let slide = 1
    if (clock) {
      const t = clock.value
      slide = failed ? failureSlide.value : panelAt(t, crossFade, shiftOf(t, resultsAt, crossFade))
    }
    return { transform: [{ translateY: (1 - slide) * PANEL_HIDDEN * panelHeight }] }
  })
  return { motion, titleStyle, panelStyle }
}
