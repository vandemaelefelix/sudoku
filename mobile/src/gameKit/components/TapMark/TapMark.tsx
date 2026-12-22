import { createContext, use } from 'react'
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { styles } from './TapMark.styles'

/** A tap that the board did not render yet. It lives on the UI thread, so it shows at once. */
export type TapMarkValues = {
  /** The tapped cell. */
  pressed: SharedValue<number>
  /** 1 while the mark shows, else 0. */
  alpha: SharedValue<number>
  /** The selected cell that the mark replaces, or -1. Its fill hides, so that two cells never look selected. */
  stale: SharedValue<number>
}

/** Null on a board that marks no taps. */
export const TapMarkContext = createContext<TapMarkValues | null>(null)

// Android blends from API 29. Below it, the mark lets the digit through instead.
const STRENGTH = Platform.OS === 'android' && Number(Platform.Version) < 29 ? 0.7 : 1

type MarkProps = { cols: number; cellSize: number; outer: number }

function Mark({ cols, cellSize, outer, pressed, alpha }: MarkProps & TapMarkValues) {
  const place = useAnimatedStyle(() => ({
    opacity: alpha.get() * STRENGTH,
    transform: [
      { translateX: outer + (pressed.get() % cols) * cellSize },
      { translateY: outer + Math.floor(pressed.get() / cols) * cellSize },
    ],
  }))
  return (
    <Animated.View
      testID="board-tap-mark"
      pointerEvents="none"
      style={[styles.mark, { width: cellSize, height: cellSize }, place]}
    />
  )
}

/** The mark of a tap. A board draws it between its cells and its lines, as it does the selection. */
export function TapMark(props: MarkProps) {
  const values = use(TapMarkContext)
  return values === null ? null : <Mark {...props} {...values} />
}

type SelectionFillProps = {
  cell: number
  style: StyleProp<ViewStyle>
  testID: string
}

function TrackedFill({ cell, style, testID, stale }: SelectionFillProps & TapMarkValues) {
  const hidden = useAnimatedStyle(() => ({ opacity: stale.get() === cell ? 0 : 1 }))
  return <Animated.View testID={testID} style={[style, hidden]} />
}

/** The fill of the selected cell. It hides as soon as a tap marks another cell. */
export function SelectionFill(props: SelectionFillProps) {
  const values = use(TapMarkContext)
  return values === null ? <View testID={props.testID} style={props.style} /> : <TrackedFill {...props} {...values} />
}
