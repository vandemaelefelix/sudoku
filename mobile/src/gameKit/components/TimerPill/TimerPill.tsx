import { Pressable, Text, View } from 'react-native'
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated'
import { useAnimatedTheme } from 'react-native-unistyles/reanimated'
import { formatClock } from '@sudoku/core'
import { Icon } from '@/components/Icon'
import { useEased } from '@/hooks/useEased'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './TimerPill.styles'

export type TimerPillProps = {
  playedMs: number
  paused: boolean
  ended: boolean
  onPause(): void
  onResume(): void
  testID?: string
  pillTestID?: string
  fillTestID?: string
}

/** The time played. It is also the pause button, until the game ends. */
export function TimerPill({
  playedMs,
  paused,
  ended,
  onPause,
  onResume,
  testID = 'timer',
  pillTestID = 'timer-pill',
  fillTestID = 'timer-pill-fill',
}: TimerPillProps) {
  const intl = useIntl()
  const time = formatClock(playedMs)
  if (ended) {
    return (
      <View
        testID={testID}
        style={styles.area}
        accessible
        accessibilityLabel={intl.formatMessage({ id: 'game.time' }, { time })}
      >
        <View testID={pillTestID} style={styles.endedPill}>
          <Text style={styles.endedTime}>{time}</Text>
        </View>
      </View>
    )
  }
  return (
    <PauseButton
      time={time}
      paused={paused}
      onPause={onPause}
      onResume={onResume}
      testID={testID}
      pillTestID={pillTestID}
      fillTestID={fillTestID}
    />
  )
}

/** The accent of a pause fades in behind the time, and the time and the icon follow, so the pill does not flash. */
function PauseButton({
  time,
  paused,
  onPause,
  onResume,
  testID,
  pillTestID,
  fillTestID,
}: {
  time: string
  paused: boolean
  onPause(): void
  onResume(): void
  testID: string
  pillTestID: string
  fillTestID: string
}) {
  const intl = useIntl()
  const { play } = useHaptics()
  const theme = useAnimatedTheme()
  const face = useEased(paused ? 1 : 0)
  const fillStyle = useAnimatedStyle(() => ({ opacity: face.get() }))
  const pauseIconStyle = useAnimatedStyle(() => ({ opacity: 1 - face.get() }))
  const timeStyle = useAnimatedStyle(() => {
    const { text, onAccent } = theme.get().colors
    return { color: interpolateColor(face.get(), [0, 1], [text, onAccent]) }
  })
  const toggle = () => {
    play('soft')
    if (paused) onResume()
    else onPause()
  }
  return (
    <Pressable
      testID={testID}
      style={({ pressed }) => [styles.area, pressed && pressedStyles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={intl.formatMessage({ id: paused ? 'game.timer.resume' : 'game.timer.pause' }, { time })}
      onPress={toggle}
    >
      <View testID={pillTestID} style={styles.pill}>
        <Animated.View testID={fillTestID} style={[styles.pausedFill, fillStyle]} pointerEvents="none" />
        <Animated.Text style={[styles.time, timeStyle]}>{time}</Animated.Text>
        <View style={styles.icon}>
          <Animated.View style={pauseIconStyle}>
            <Icon name="pause" tone="text" size={16} />
          </Animated.View>
          <Animated.View style={[styles.iconLayer, fillStyle]}>
            <Icon name="play" tone="onAccent" size={16} />
          </Animated.View>
        </View>
      </View>
    </Pressable>
  )
}
