import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { OpartBusyWave, WAVE_PERIOD } from '@/theme/decorations/OpartWaves'
import { BUSY_PERIOD_MS } from './BusyWave.constants'
import { styles } from './BusyWave.styles'

/** The mark of a control that waits for an action. The app has no spinner. The line stays still with Reduce Motion. */
export function BusyWave({ color }: { color: string }) {
  const reduceMotion = useReducedMotion()
  const x = useSharedValue(0)
  useEffect(() => {
    if (reduceMotion) return
    // One period to the left, then again: the line looks endless.
    x.set(withRepeat(withTiming(-WAVE_PERIOD, { duration: BUSY_PERIOD_MS, easing: Easing.linear }), -1))
    return () => {
      cancelAnimation(x)
      x.set(0)
    }
  }, [reduceMotion, x])
  const moveStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))
  return (
    <View testID="busy-wave" pointerEvents="none" style={styles.window}>
      <Animated.View style={moveStyle}>
        <OpartBusyWave color={color} />
      </Animated.View>
    </View>
  )
}
