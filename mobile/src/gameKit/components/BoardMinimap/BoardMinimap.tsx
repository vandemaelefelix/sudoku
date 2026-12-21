import { useEffect, useMemo } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { MINIMAP_FADE_DELAY_MS, MINIMAP_FADE_MS } from '@/gameKit/constants/boardCamera.constants'
import {
  clampNumber,
  minimapSize,
  viewportRectInBoard,
  type BoardGeometry,
  type MinimapCorner,
} from '@/gameKit/utils/boardCamera.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { styles } from './BoardMinimap.styles'

export type BoardMinimapProps = {
  geometry: BoardGeometry
  scale: SharedValue<number>
  tx: SharedValue<number>
  ty: SharedValue<number>
  reduceMotion: SharedValue<boolean>
  visible: boolean
  corner: MinimapCorner
  /** Incremented on camera activity to show the minimap and restart its idle fade timer. */
  activity: number
  onPanTo(boardX: number, boardY: number): void
  testID?: string
}

function buildMinimapGesture(
  mapWidth: number,
  mapHeight: number,
  boardWidth: number,
  boardHeight: number,
  onPanTo: (boardX: number, boardY: number) => void,
) {
  const sendPoint = (x: number, y: number) => {
    'worklet'
    if (mapWidth <= 0 || mapHeight <= 0) return
    const bx = clampNumber(x / mapWidth, 0, 1) * boardWidth
    const by = clampNumber(y / mapHeight, 0, 1) * boardHeight
    scheduleOnRN(onPanTo, bx, by)
  }

  return Gesture.Pan()
    .minDistance(0)
    .onBegin((event) => {
      sendPoint(event.x, event.y)
    })
    .onUpdate((event) => {
      sendPoint(event.x, event.y)
    })
}

/**
 * Small corner overview showing the board outline and the current viewport rectangle while zoomed.
 * Fades after 1.5 s idle. Tap or drag moves the viewport to that point on the board.
 */
export function BoardMinimap({
  geometry,
  scale,
  tx,
  ty,
  reduceMotion,
  visible,
  corner,
  activity,
  onPanTo,
  testID = 'board-minimap',
}: BoardMinimapProps) {
  const intl = useIntl()
  const map = minimapSize(geometry.boardWidth, geometry.boardHeight)
  const opacity = useSharedValue(visible ? 1 : 0)

  useEffect(() => {
    if (!visible || activity <= 0) {
      opacity.set(0)
      return
    }
    opacity.set(1)
    const duration = reduceMotion.get() ? 0 : MINIMAP_FADE_MS
    opacity.set(withDelay(MINIMAP_FADE_DELAY_MS, withTiming(0, { duration })))
  }, [activity, opacity, reduceMotion, visible])

  const gesture = useMemo(
    () => buildMinimapGesture(map.width, map.height, geometry.boardWidth, geometry.boardHeight, onPanTo),
    [geometry.boardHeight, geometry.boardWidth, map.height, map.width, onPanTo],
  )

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
  }))

  const rectStyle = useAnimatedStyle(() => {
    const view = viewportRectInBoard({ scale: scale.get(), tx: tx.get(), ty: ty.get() }, geometry)
    const ratioX = geometry.boardWidth > 0 ? map.width / geometry.boardWidth : 0
    const ratioY = geometry.boardHeight > 0 ? map.height / geometry.boardHeight : 0
    return {
      left: view.left * ratioX,
      top: view.top * ratioY,
      width: Math.max(0, (view.right - view.left) * ratioX),
      height: Math.max(0, (view.bottom - view.top) * ratioY),
    }
  })

  if (!visible || map.width <= 0 || map.height <= 0) return null

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        testID={testID}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={intl.formatMessage({ id: 'board.zoom.minimap' })}
        style={[
          styles.container,
          corner === 'bottomLeft' ? styles.bottomLeft : styles.bottomRight,
          { width: map.width, height: map.height },
          containerStyle,
        ]}
      >
        <View pointerEvents="none" style={{ width: map.width, height: map.height }}>
          <Animated.View testID={`${testID}-viewport`} style={[styles.viewport, rectStyle]} />
        </View>
      </Animated.View>
    </GestureDetector>
  )
}
