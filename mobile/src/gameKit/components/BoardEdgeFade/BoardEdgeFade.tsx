import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { EDGE_FADE_PT } from '@/gameKit/constants/boardCamera.constants'
import { clampNumber, hiddenEdges, type BoardGeometry, type BoardRect } from '@/gameKit/utils/boardCamera.utils'
import { styles } from './BoardEdgeFade.styles'

type FadeProps = {
  geometry: BoardGeometry
  scale: SharedValue<number>
  tx: SharedValue<number>
  ty: SharedValue<number>
}

function Fade({ side, geometry, scale, tx, ty }: FadeProps & { side: keyof BoardRect }) {
  const fade = useAnimatedStyle(() => {
    const hidden = hiddenEdges({ scale: scale.get(), tx: tx.get(), ty: ty.get() }, geometry)
    return { opacity: clampNumber(hidden[side] / EDGE_FADE_PT, 0, 1) }
  })
  return (
    <Animated.View
      testID={`board-edge-fade-${side}`}
      pointerEvents="none"
      style={[styles[side], side !== 'top' && { marginBottom: geometry.bottomInset ?? 0 }, fade]}
    />
  )
}

/**
 * A soft edge to the page on each side of the viewport that has board out of view. It takes no touch. sides: false when
 * the viewport ends at the screen edges, where the board runs out of view without a fade.
 */
export function BoardEdgeFade({ sides = true, ...props }: FadeProps & { sides?: boolean }) {
  return (
    <>
      {sides && <Fade side="left" {...props} />}
      <Fade side="top" {...props} />
      {sides && <Fade side="right" {...props} />}
      <Fade side="bottom" {...props} />
    </>
  )
}
