import { useEffect } from 'react'
import { Pressable, Text } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import { useAnimatedTheme } from 'react-native-unistyles/reanimated'
import { KEY_DONE, NOTE_SWAP_SCALE } from '@/gameKit/constants/keypad.constants'
import { keyDoneLook } from '@/gameKit/utils/keypad.utils'
import { useEased } from '@/hooks/useEased'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { easeOut } from '@/utils/motion.utils'
import { styles } from './NumberKey.styles'

export type NumberKeyProps<TDigit extends number = number> = {
  digit: TDigit
  notesMode: boolean
  complete: boolean
  disabled: boolean
  onPress(digit: TDigit): void
  testID?: string
  pressableTestID?: string | undefined
  completeLabelId?: 'game.key.complete' | 'game.key.placed'
}

export function NumberKey<TDigit extends number = number>({
  digit,
  notesMode,
  complete,
  disabled,
  onPress,
  testID,
  pressableTestID,
  completeLabelId = 'game.key.complete',
}: NumberKeyProps<TDigit>) {
  const reduceMotion = useReducedMotion()
  const theme = useAnimatedTheme()
  // A key that is complete on mount (a resumed game) starts at the end state and does not animate.
  const progress = useSharedValue(complete ? 1 : 0)
  // An undo opens the key again. The key then only fades back: a pop on the way back would read as a new completion.
  const reopening = useSharedValue(false)
  useEffect(() => {
    reopening.set(!complete)
    progress.set(
      complete
        ? withTiming(1, { duration: KEY_DONE.durationMs, easing: Easing.linear })
        : withTiming(0, { duration: KEY_DONE.reopenMs, easing: easeOut }),
    )
  }, [complete, progress, reopening])
  const look = useAnimatedStyle(() => {
    const { opacity, scale } = keyDoneLook(
      progress.get(),
      reduceMotion || reopening.get(),
      theme.get().opacity.disabled,
    )
    return { opacity, transform: [{ scale }] }
  })
  // 0 shows the number, 1 the note. The two labels crossfade, and each scales a little toward the size of the other.
  const intl = useIntl()
  const notes = useEased(notesMode ? 1 : 0)
  const digitStyle = useAnimatedStyle(() => {
    const scale = reduceMotion ? 1 : 1 - (1 - NOTE_SWAP_SCALE) * notes.get()
    return { opacity: 1 - notes.get(), transform: [{ scale }] }
  })
  const noteStyle = useAnimatedStyle(() => {
    const scale = reduceMotion ? 1 : 1 / NOTE_SWAP_SCALE - (1 / NOTE_SWAP_SCALE - 1) * notes.get()
    return { opacity: notes.get(), transform: [{ scale }] }
  })
  const name = intl.formatMessage({ id: notesMode ? 'game.key.note' : 'game.key.enter' }, { digit })
  const off = disabled || complete
  return (
    <Animated.View testID={testID ?? `number-key-${digit}`} style={look}>
      <Pressable
        testID={pressableTestID}
        accessibilityRole="button"
        accessibilityLabel={complete ? intl.formatMessage({ id: completeLabelId }, { name }) : name}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => onPress(digit)}
        style={({ pressed }) => [styles.key, !complete && styles.raised, pressed && pressedStyles.pressed]}
      >
        <Animated.Text allowFontScaling={false} style={[styles.digit, digitStyle]}>
          {digit}
        </Animated.Text>
        <Animated.View style={[styles.noteLayer, noteStyle]} pointerEvents="none">
          <Text allowFontScaling={false} style={styles.noteDigit}>
            {digit}
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  )
}
