import type { ReactNode } from 'react'
import { Pressable, Text, View, type GestureResponderEvent } from 'react-native'
import Animated, { FadeIn, ReduceMotion, useAnimatedStyle } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { BusyWave } from '@/components/BusyWave'
import { useEased } from '@/hooks/useEased'
import { pressedStyles } from '@/theme/pressed.styles'
import { easeOut } from '@/utils/motion.utils'
import { COMPACT_MAX_SCALE, LABEL_FADE_MS } from './PanelButton.constants'
import { styles } from './PanelButton.styles'

type PanelButtonProps = {
  testID?: string | undefined
  label: string
  /** primary: the main action. second: another action, outlined. text: a quiet action without fill or border, such as Cancel. */
  kind: 'primary' | 'second' | 'text'
  onPress?: ((event?: GestureResponderEvent) => void) | undefined
  disabled?: boolean
  /** An action of this button runs. It does not act, and a wave line moves under the label. Its size does not change. */
  busy?: boolean | undefined
  /** A mark before the label, such as the Google logo. */
  icon?: ReactNode
  /** A second line under the label, for the kinds primary and second. */
  caption?: string | undefined
  /** When VoiceOver must say more than the label and the caption. */
  accessibilityLabel?: string | undefined
  /** Where the text is. start: at the left. between: the label at the left, the caption at the right. */
  align?: 'center' | 'start' | 'between'
  /** Takes the free width of its row. */
  grow?: boolean
  accessibilityHint?: string | undefined
  /** For a toggle such as Solve. */
  pressed?: boolean
  /** A new label fades in, so the button keeps its place while its text changes. */
  animateLabel?: boolean
  /** The height of a touch target, for a row of buttons in a small panel such as the hint card. */
  compact?: boolean
}

/** The button of the app, in the button tokens of the theme. It fades between enabled and disabled. */
export function PanelButton({
  testID,
  label,
  kind,
  onPress,
  disabled = false,
  busy,
  icon,
  caption,
  accessibilityLabel,
  align = 'center',
  grow = false,
  accessibilityHint,
  pressed,
  animateLabel = false,
  compact = false,
}: PanelButtonProps) {
  const { theme } = useUnistyles()
  const inactive = disabled || busy === true
  const opacity = useEased(disabled && busy !== true ? theme.opacity.disabled : 1)
  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  return (
    <Animated.View
      testID={testID === undefined ? undefined : `${testID}-fade`}
      style={[grow && styles.grow, fadeStyle]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{
          disabled: inactive,
          ...(busy === undefined ? {} : { busy }),
          ...(pressed === undefined ? {} : { selected: pressed }),
        }}
        disabled={inactive}
        onPress={onPress}
        style={({ pressed: down }) => [
          styles.button,
          styles[kind],
          grow && styles.grow,
          compact && styles.compact,
          align !== 'center' && styles[align],
          down && pressedStyles.pressed,
        ]}
      >
        {icon}
        <View style={[styles.labels, align !== 'center' && styles[`${align}Labels`]]}>
          <Animated.Text
            key={label}
            {...(animateLabel
              ? { entering: FadeIn.duration(LABEL_FADE_MS).easing(easeOut).reduceMotion(ReduceMotion.Never) }
              : {})}
            {...(compact ? { maxFontSizeMultiplier: COMPACT_MAX_SCALE } : {})}
            style={styles[`${kind}Text`]}
          >
            {label}
          </Animated.Text>
          {caption !== undefined && (
            <Text style={kind === 'primary' ? styles.primaryCaption : styles.secondCaption}>{caption}</Text>
          )}
        </View>
        {busy === true && (
          <View style={styles.busy} pointerEvents="none">
            <BusyWave color={kind === 'primary' ? theme.components.button.onPrimary : theme.colors.text} />
          </View>
        )}
      </Pressable>
    </Animated.View>
  )
}
