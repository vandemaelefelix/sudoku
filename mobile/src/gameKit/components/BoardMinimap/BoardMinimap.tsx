import { useMemo } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { cancelAnimation, useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { TOUCH_MINIMAP } from '@/gameKit/constants/boardCamera.constants'
import { holdControls, releaseControls } from '@/gameKit/hooks/useFadingControls'
import {
  clampNumber,
  minimapSize,
  panToMinimapPoint,
  viewportRectInBoard,
  type BoardGeometry,
  type MinimapCorner,
} from '@/gameKit/utils/boardCamera.utils'
import { styles } from './BoardMinimap.styles'

export type BoardMinimapProps = {
  geometry: BoardGeometry
  scale: SharedValue<number>
  tx: SharedValue<number>
  ty: SharedValue<number>
  opacity: SharedValue<number>
  /** False once the minimap has faded out: it takes no touch then. */
  shown: boolean
  /** The touch state of useFadingControls: a drag keeps the controls. */
  held: SharedValue<number>
  touches: SharedValue<number>
  visible: boolean
  corner: MinimapCorner
  onDragStart(): void
  onDragEnd(): void
  testID?: string
}

function buildMinimapGesture({
  geometry,
  scale,
  tx,
  ty,
  onDragStart,
  onDragEnd,
  held,
  touches,
}: Pick<BoardMinimapProps, 'geometry' | 'scale' | 'tx' | 'ty' | 'onDragStart' | 'onDragEnd' | 'held' | 'touches'>) {
  const map = minimapSize(geometry.boardWidth, geometry.boardHeight)
  // The drag moves the camera on the UI thread, with no round trip to JS per frame.
  const moveTo = (x: number, y: number) => {
    'worklet'
    if (map.width <= 0 || map.height <= 0) return
    const next = panToMinimapPoint(
      { scale: scale.get(), tx: tx.get(), ty: ty.get() },
      clampNumber(x / map.width, 0, 1) * geometry.boardWidth,
      clampNumber(y / map.height, 0, 1) * geometry.boardHeight,
      geometry,
    )
    tx.set(next.tx)
    ty.set(next.ty)
  }

  return Gesture.Pan()
    .minDistance(0)
    .onBegin((event) => {
      holdControls(held, touches, TOUCH_MINIMAP)
      cancelAnimation(scale)
      cancelAnimation(tx)
      cancelAnimation(ty)
      scheduleOnRN(onDragStart)
      moveTo(event.x, event.y)
    })
    .onUpdate((event) => {
      moveTo(event.x, event.y)
    })
    .onFinalize(() => {
      releaseControls(held, TOUCH_MINIMAP)
      scheduleOnRN(onDragEnd)
    })
}

/**
 * Small corner overview showing the board outline and the current viewport rectangle while zoomed.
 * Tap or drag moves the viewport to that point on the board.
 */
export function BoardMinimap({
  geometry,
  scale,
  tx,
  ty,
  opacity,
  shown,
  held,
  touches,
  visible,
  corner,
  onDragStart,
  onDragEnd,
  testID = 'board-minimap',
}: BoardMinimapProps) {
  const map = minimapSize(geometry.boardWidth, geometry.boardHeight)
  const gesture = useMemo(
    () => buildMinimapGesture({ geometry, scale, tx, ty, onDragStart, onDragEnd, held, touches }),
    [geometry, held, onDragEnd, onDragStart, scale, touches, tx, ty],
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
        // A screen reader cannot drag it. The Fit icon and the auto-pan do its work there.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents={shown ? 'auto' : 'none'}
        style={[
          styles.container,
          corner === 'bottomLeft' ? styles.bottomLeft : styles.bottomRight,
          { width: map.width, height: map.height, marginBottom: geometry.bottomInset ?? 0 },
          containerStyle,
        ]}
      >
        <View pointerEvents="none" style={{ width: map.width, height: map.height }}>
          <View style={styles.backdrop} />
          <Animated.View testID={`${testID}-viewport`} style={[styles.viewport, rectStyle]} />
        </View>
      </Animated.View>
    </GestureDetector>
  )
}
