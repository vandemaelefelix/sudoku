import { useEffect } from 'react'
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { UnistylesRuntime } from 'react-native-unistyles'
import { WAVE_PEAK_AT } from '@/constants/pulse.constants'
import { easeOut } from '@/utils/motion.utils'
import { styles } from './Cell.styles'

/** A wave of the accent colour that rises and fades once when it mounts. The grid gates it with Reduce Motion, so the timing here ignores that setting. */
export function CellPulse({ cell }: { cell: number }) {
  const opacity = useSharedValue(0)
  useEffect(() => {
    const { motion, components } = UnistylesRuntime.getTheme()
    const options = { easing: easeOut, reduceMotion: ReduceMotion.Never }
    opacity.set(
      withSequence(
        withTiming(components.pulse.waveOpacity, { ...options, duration: motion.long * WAVE_PEAK_AT }),
        withTiming(0, { ...options, duration: motion.long * (1 - WAVE_PEAK_AT) }),
      ),
    )
  }, [opacity])
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  return <Animated.View testID={`tectonic-cell-${cell}-pulse`} style={[styles.overlay, styles.pulse, style]} />
}
