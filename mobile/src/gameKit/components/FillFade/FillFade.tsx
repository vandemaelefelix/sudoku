import { useEffect, useState } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { FILL_FADE_MS } from '@/gameKit/constants/mark.constants'
import { easeOut } from '@/utils/motion.utils'

function FillOver({
  style,
  fade,
  testID,
}: {
  style: StyleProp<ViewStyle>
  fade: boolean
  testID?: string | undefined
}) {
  const opacity = useSharedValue(fade ? 0 : 1)
  useEffect(() => {
    if (fade) opacity.set(withTiming(1, { duration: FILL_FADE_MS, easing: easeOut, reduceMotion: ReduceMotion.Never }))
  }, [fade, opacity])
  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }))
  return (
    <Animated.View testID={testID ? `${testID}-fade` : undefined} style={[StyleSheet.absoluteFill, fadeStyle]}>
      <View testID={testID} style={[StyleSheet.absoluteFill, style]} />
    </Animated.View>
  )
}

/** Crossfades a fill layer when fillKey changes (e.g. assist preview toggles in Settings). */
export function FillFade({
  fillKey,
  style,
  styleFor,
  testID,
}: {
  fillKey: string
  style?: StyleProp<ViewStyle>
  styleFor(key: string): StyleProp<ViewStyle>
  testID?: string | undefined
}) {
  const [layers, setLayers] = useState({ under: fillKey, over: fillKey })
  if (layers.over !== fillKey) setLayers({ under: layers.over, over: fillKey })
  return (
    <>
      <View testID={testID ? `${testID}-under` : undefined} style={[StyleSheet.absoluteFill, styleFor(layers.under)]} />
      <FillOver
        key={layers.over}
        style={style ?? styleFor(layers.over)}
        fade={layers.under !== layers.over}
        testID={styleFor(layers.over) !== undefined ? testID : undefined}
      />
    </>
  )
}
