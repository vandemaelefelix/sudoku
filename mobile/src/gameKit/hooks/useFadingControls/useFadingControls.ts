import { useState } from 'react'
import {
  ReduceMotion,
  useAnimatedReaction,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { CONTROLS_FADE_DELAY_MS, CONTROLS_FADE_MS } from '@/gameKit/constants/boardCamera.constants'

/** A finger is down on the thing of this bit: the controls show and stay. */
export function holdControls(held: SharedValue<number>, touches: SharedValue<number>, bit: number) {
  'worklet'
  held.set(held.get() | bit)
  // A count, so a touch that lifts within one frame still counts as a change.
  touches.set(touches.get() + 1)
}

export function releaseControls(held: SharedValue<number>, bit: number) {
  'worklet'
  held.set(held.get() & ~bit)
}

/**
 * The opacity of the controls over a board: 1 while the camera moves or a finger is down, then 0 after a time without both.
 * shown turns false when the fade ends, so a hidden control can refuse touches.
 */
export function useFadingControls(
  scale: SharedValue<number>,
  tx: SharedValue<number>,
  ty: SharedValue<number>,
  reduceMotion: SharedValue<boolean>,
) {
  const opacity = useSharedValue(1)
  const on = useSharedValue(true)
  const [shown, setShown] = useState(true)
  const held = useSharedValue(0)
  const touches = useSharedValue(0)

  useAnimatedReaction(
    () => `${scale.get()} ${tx.get()} ${ty.get()} ${held.get()} ${touches.get()}`,
    (state, previous) => {
      if (state === previous) return
      if (!on.get()) {
        on.set(true)
        scheduleOnRN(setShown, true)
      }
      opacity.set(1)
      if (held.get() !== 0) return
      // Never: with Reduce Motion on, Reanimated skips a delay, and the controls would vanish at once.
      const fade = withTiming(
        0,
        { duration: reduceMotion.get() ? 0 : CONTROLS_FADE_MS, reduceMotion: ReduceMotion.Never },
        (finished) => {
          if (!finished) return
          on.set(false)
          scheduleOnRN(setShown, false)
        },
      )
      opacity.set(withDelay(CONTROLS_FADE_DELAY_MS, fade, ReduceMotion.Never))
    },
  )

  return { opacity, shown, held, touches }
}
