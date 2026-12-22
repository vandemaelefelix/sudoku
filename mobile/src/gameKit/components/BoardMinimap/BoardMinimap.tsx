import { View } from 'react-native'
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { minimapSize, viewportRectInBoard, type BoardGeometry } from '@/gameKit/utils/boardCamera.utils'
import { styles } from './BoardMinimap.styles'

export type BoardMinimapProps = {
  geometry: BoardGeometry
  scale: SharedValue<number>
  tx: SharedValue<number>
  ty: SharedValue<number>
  opacity: SharedValue<number>
  /** True while the minimap stays out of the way of a tap behind it. */
  ducked: SharedValue<boolean>
  visible: boolean
  testID?: string
}

/**
 * Small overview in the bottom-right corner that shows the board outline and the current viewport while zoomed. It only
 * shows: every touch goes to the board behind it.
 */
export function BoardMinimap({
  geometry,
  scale,
  tx,
  ty,
  opacity,
  ducked,
  visible,
  testID = 'board-minimap',
}: BoardMinimapProps) {
  const map = minimapSize(geometry.boardWidth, geometry.boardHeight)

  const containerStyle = useAnimatedStyle(() => ({
    opacity: ducked.get() ? 0 : opacity.get(),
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
    <Animated.View
      testID={testID}
      // It says nothing that a screen reader can use.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[
        styles.container,
        styles.bottomRight,
        { width: map.width, height: map.height, marginBottom: geometry.bottomInset ?? 0 },
        containerStyle,
      ]}
    >
      <View pointerEvents="none" style={{ width: map.width, height: map.height }}>
        <View style={styles.backdrop} />
        <Animated.View testID={`${testID}-viewport`} style={[styles.viewport, rectStyle]} />
      </View>
    </Animated.View>
  )
}
