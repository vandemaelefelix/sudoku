import { useEffect } from 'react'
import { Pressable } from 'react-native'
import Animated, {
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { FIXED_COLORS } from '@/theme/fixed.colors'
import { pressedStyles } from '@/theme/pressed.styles'
import { easeOut } from '@/utils/motion.utils'
import { HIGHLIGHT_MS, REST_SCALE } from './ZoomBar.constants'
import { styles } from './ZoomBar.styles'

/**
 * One preset. The highlight grows and takes its colours with one timing. With Reduce Motion the size changes at once,
 * and only the colours fade.
 */
export function ZoomPresetButton({
  testID,
  label,
  text,
  selected,
  onPress,
}: {
  testID: string
  label: string
  text: string
  selected: boolean
  onPress: () => void
}) {
  const reduceMotion = useReducedMotion()
  const progress = useSharedValue(selected ? 1 : 0)
  useEffect(() => {
    progress.set(
      withTiming(selected ? 1 : 0, { duration: HIGHLIGHT_MS, easing: easeOut, reduceMotion: ReduceMotion.Never }),
    )
  }, [selected, progress])
  const circleStyle = useAnimatedStyle(() => {
    const size = reduceMotion ? Number(selected) : progress.value
    return {
      backgroundColor: interpolateColor(progress.value, [0, 1], [FIXED_COLORS.closeFill, FIXED_COLORS.zoomFill]),
      transform: [{ scale: REST_SCALE + (1 - REST_SCALE) * size }],
    }
  })
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [FIXED_COLORS.closeIcon, FIXED_COLORS.cameraAccent]),
  }))
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.preset, pressed && pressedStyles.pressed]}
      onPress={onPress}
    >
      <Animated.View style={[styles.circle, circleStyle]}>
        <Animated.Text style={[styles.value, textStyle]}>{text}</Animated.Text>
      </Animated.View>
    </Pressable>
  )
}
