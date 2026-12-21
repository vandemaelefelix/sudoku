import { View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated'
import { useEased } from '@/hooks/useEased'
import { DOT_NOW_SCALE } from './CheckProgress.constants'
import { styles } from './CheckProgress.styles'

export type CheckDot = { key: string | number; done: boolean; now: boolean }

/** One dot of the check progress. The done fill and the current mark fade in, so the progress moves instead of jumps. */
function ProgressDot({ done, now }: { done: boolean; now: boolean }) {
  const reduceMotion = useReducedMotion()
  const doneFill = useEased(done ? 1 : 0)
  const nowMark = useEased(now ? 1 : 0)
  const doneStyle = useAnimatedStyle(() => ({ opacity: doneFill.get() }))
  const nowStyle = useAnimatedStyle(() => {
    const scale = reduceMotion ? DOT_NOW_SCALE : 1 + (DOT_NOW_SCALE - 1) * nowMark.get()
    return { opacity: nowMark.get(), transform: [{ scale }] }
  })
  return (
    <View testID={now ? 'progress-dot-now' : done ? 'progress-dot-done' : 'progress-dot'} style={styles.dot}>
      <Animated.View style={[styles.dotLayer, styles.dotDone, doneStyle]} />
      <Animated.View style={[styles.dotLayer, styles.dotNow, nowStyle]} />
    </View>
  )
}

/** The dots of the items that the scan was unsure of, in reading order, for the check state of the correction panel. */
export function CheckProgress({ dots, label }: { dots: readonly CheckDot[]; label: string }) {
  return (
    <View
      testID="correction-progress"
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={styles.progress}
    >
      {dots.map(({ key, done, now }) => (
        <ProgressDot key={key} done={done} now={now} />
      ))}
    </View>
  )
}
