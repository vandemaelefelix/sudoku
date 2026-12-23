import type { ReactNode, Ref } from 'react'
import {
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { styles } from './BottomSheet.styles'

/** Points: the room under the last control, above the bottom inset. */
const BOTTOM_PADDING = 20

export type SheetFrameProps = {
  /** 0 with the sheet in place, 1 with the sheet below the screen and no scrim. */
  rise: SharedValue<number>
  title: string
  subtitle?: string | undefined
  titleRef?: Ref<Text> | undefined
  /** A tap outside and the escape gesture. Without it, the player must answer with a control of the sheet. */
  onDismiss?: (() => void) | undefined
  /** The sheet itself. */
  testID?: string | undefined
  /** The whole layer: the scrim and the sheet. */
  rootTestID?: string | undefined
  backdropTestID?: string | undefined
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

/** The one look of a sheet: a scrim that fades while a square sheet rises from the bottom edge. */
export function SheetFrame({
  rise,
  title,
  subtitle,
  titleRef,
  onDismiss,
  testID,
  rootTestID,
  backdropTestID,
  style,
  children,
}: SheetFrameProps) {
  const { top, bottom } = useSafeAreaInsets()
  // Until the layout is known, the sheet starts a whole window down, so it never shows early.
  const height = useSharedValue(useWindowDimensions().height)
  const scrimStyle = useAnimatedStyle(() => ({ opacity: 1 - rise.value }))
  const riseStyle = useAnimatedStyle(() => ({ transform: [{ translateY: rise.value * height.value }] }))
  const measure = ({ nativeEvent }: LayoutChangeEvent) => height.set(nativeEvent.layout.height)
  return (
    <View testID={rootTestID} accessibilityViewIsModal style={[styles.root, style]}>
      <Animated.View testID={rootTestID && `${rootTestID}-scrim`} style={[styles.scrim, scrimStyle]} />
      {onDismiss !== undefined && (
        <Pressable
          testID={backdropTestID}
          importantForAccessibility="no"
          accessibilityElementsHidden
          onPress={onDismiss}
          style={styles.dismiss}
        />
      )}
      <Animated.View
        testID={testID}
        accessibilityViewIsModal
        onAccessibilityEscape={onDismiss}
        onLayout={measure}
        style={[styles.sheet, { marginTop: top, paddingBottom: bottom + BOTTOM_PADDING }, riseStyle]}
      >
        <View style={styles.content}>
          <View>
            <Text ref={titleRef} accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {subtitle !== undefined && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
          {children}
        </View>
      </Animated.View>
    </View>
  )
}
