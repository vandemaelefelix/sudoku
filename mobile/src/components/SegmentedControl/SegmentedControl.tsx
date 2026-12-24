import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { pressedStyles } from '@/theme/pressed.styles'
import { easeInOut } from '@/utils/motion.utils'
import { INDICATOR_MS } from './SegmentedControl.constants'
import { styles } from './SegmentedControl.styles'

type SegmentedControlProps<T extends string> = {
  /** A disabled option keeps its cell, faded, and does not act. accessibilityLabel: when the screen reader must say more than the label. */
  options: readonly { value: T; label: string; accessibilityLabel?: string; disabled?: boolean }[]
  value: T
  onChange(value: T): void
  /** The indicator is <testID>-indicator, the cells view <testID>-indicator-cells and each cell <testID>-<value>. */
  testID: string
  /** The item that the choice belongs to. A new item places the indicator at once: it is no new choice. */
  placeKey?: string | number
  /** tabs: the control is a tab bar for VoiceOver, with the role tab on each cell. */
  kind?: 'buttons' | 'tabs'
}

/**
 * The label takes the on-accent colour by the share of its cell that the fill covers, so it is never white on the page.
 * index: the cell of this label. x and width: the indicator.
 */
function Label({
  label,
  index,
  x,
  width,
}: {
  label: string
  index: number
  x: SharedValue<number>
  width: SharedValue<number>
}) {
  const { theme } = useUnistyles()
  const { textMuted, onAccent } = theme.colors
  const colorStyle = useAnimatedStyle(() => {
    const cell = width.get()
    const t = cell === 0 ? 0 : Math.max(0, 1 - Math.abs(x.get() / cell - index))
    // The ends are the theme colours themselves. Only the way between them is a mix.
    return { color: t === 0 ? textMuted : t === 1 ? onAccent : interpolateColor(t, [0, 1], [textMuted, onAccent]) }
  })
  return <Animated.Text style={[styles.label, colorStyle]}>{label}</Animated.Text>
}

/**
 * A row of cells in the grid language (ADR-026). The cells have equal widths, the width of the content box of the frame
 * divided by the number of cells, so the indicator cannot drift from them. The indicator is one cell: it moves with one
 * timing, the same as the Reduce Motion rule of Reanimated. The first layout and a new width place it at once.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testID,
  kind = 'buttons',
  placeKey,
}: SegmentedControlProps<T>) {
  const { theme } = useUnistyles()
  const [inner, setInner] = useState(0)
  const cell = inner / options.length
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  const x = useSharedValue(0)
  const width = useSharedValue(0)
  const placedFor = useRef({ cell: 0, placeKey })
  useEffect(() => {
    if (cell === 0) return
    const target = index * cell
    width.set(cell)
    // The first layout, a new cell width and a new item place the indicator at once. A new choice slides it, x and width
    // together.
    if (placedFor.current.cell !== cell || placedFor.current.placeKey !== placeKey) {
      placedFor.current = { cell, placeKey }
      x.set(target)
      return
    }
    x.set(withTiming(target, { duration: INDICATOR_MS, easing: easeInOut }))
  }, [cell, index, placeKey, x, width])
  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: width.get() === 0 ? 0 : 1,
    width: width.get(),
    transform: [{ translateX: x.get() }],
  }))
  const line = theme.components.button.outlineWidth
  return (
    <View accessibilityRole={kind === 'tabs' ? 'tablist' : undefined} style={styles.frame}>
      <View
        testID={`${testID}-indicator-cells`}
        style={styles.cells}
        onLayout={({ nativeEvent }) => setInner(nativeEvent.layout.width)}
      >
        {cell > 0 &&
          options
            .slice(1)
            .map((option, i) => (
              <View
                key={option.value}
                pointerEvents="none"
                style={[styles.divider, { left: (i + 1) * cell - line / 2 }]}
              />
            ))}
        <Animated.View testID={`${testID}-indicator`} pointerEvents="none" style={[styles.indicator, indicatorStyle]} />
        {options.map(({ value: option, label, accessibilityLabel = label, disabled = false }, i) => {
          const selected = option === value
          return (
            <Pressable
              key={option}
              testID={`${testID}-${option}`}
              accessibilityRole={kind === 'tabs' ? 'tab' : 'button'}
              accessibilityLabel={accessibilityLabel}
              accessibilityState={disabled ? { selected, disabled } : { selected }}
              {...(disabled && { disabled: true })}
              onPress={() => onChange(option)}
              style={({ pressed }) => [styles.segment, disabled && styles.disabled, pressed && pressedStyles.pressed]}
            >
              <Label label={label} index={i} x={x} width={width} />
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
