import { useEffect, useMemo, useRef } from 'react'
import { AccessibilityInfo } from 'react-native'
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { UnistylesRuntime } from 'react-native-unistyles'
import { NO_PULSE } from '@/constants/pulse.constants'
import { solvedDelays } from '@/gameKit/utils/solvedPulse.utils'
import type { Pulse } from '@/hooks/usePulse'
import { pulseDuration, pulseLook, type PulseLook } from '@/utils/pulse.utils'

/**
 * The pulse of a solved scan: it starts when `active` turns true, from the centre cell, with the theme tokens of the game pulse.
 * Reduce Motion keeps it still. The hook reads the live setting like usePulse does, because Reanimated reads it at app start only.
 */
export function useSolvedPulse(active: boolean, rows = 9, cols = 9): Pulse {
  const still = useMemo<readonly number[]>(() => Array.from({ length: rows * cols }, () => NO_PULSE), [rows, cols])
  const delays = useSharedValue<readonly number[]>(still)
  const elapsed = useSharedValue(0)
  const look = useSharedValue<PulseLook>(pulseLook(UnistylesRuntime.getTheme()))
  const reduceMotion = useRef(useReducedMotion())
  useEffect(() => {
    let mounted = true
    const follow = (enabled: boolean) => {
      reduceMotion.current = enabled
      if (!enabled) return
      cancelAnimation(elapsed)
      delays.set(still)
    }
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => mounted && follow(enabled))
      .catch(() => undefined)
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', follow)
    return () => {
      mounted = false
      subscription.remove()
    }
  }, [delays, elapsed, still])
  useEffect(() => {
    if (!active) {
      cancelAnimation(elapsed)
      delays.set(still)
      return
    }
    if (reduceMotion.current) return
    const next = pulseLook(UnistylesRuntime.getTheme())
    const nextDelays = solvedDelays(rows, cols, next.stepMs)
    const end = pulseDuration(nextDelays, next)
    cancelAnimation(elapsed)
    elapsed.set(0)
    look.set(next)
    delays.set(nextDelays)
    elapsed.set(withTiming(end, { duration: end, easing: Easing.linear, reduceMotion: ReduceMotion.Never }))
  }, [active, rows, cols, still, delays, elapsed, look])
  return useMemo(() => ({ delays, elapsed, look }), [delays, elapsed, look])
}
