import type { RefObject } from 'react'
import { View } from 'react-native'
import { BlurView } from 'expo-blur'
import Animated, {
  createAnimatedComponent,
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { BLUR_INTENSITY, BLUR_WASH_OPACITY, EDGE_FADE_PT } from '@/gameKit/constants/boardCamera.constants'
import { clampNumber, hiddenEdges, type BoardGeometry } from '@/gameKit/utils/boardCamera.utils'
import { styles } from './BoardBlur.styles'

const AnimatedBlurView = createAnimatedComponent(BlurView)

/** Points from the viewport to the top and the bottom edge of the screen. */
export type BlurCover = { top: number; bottom: number }

type CoverProps = {
  geometry: BoardGeometry
  scale: SharedValue<number>
  tx: SharedValue<number>
  ty: SharedValue<number>
  /** The view that holds the board. Android blurs only the content of this view. */
  target: RefObject<View | null>
}

function Cover({
  side,
  height,
  geometry,
  scale,
  tx,
  ty,
  target,
}: CoverProps & { side: 'top' | 'bottom'; height: number }) {
  const { theme } = useUnistyles()
  // 0 while the board does not reach past this side, so a board at fit looks as it does without a cover.
  const strength = () => {
    'worklet'
    const hidden = hiddenEdges({ scale: scale.get(), tx: tx.get(), ty: ty.get() }, geometry)
    return clampNumber(hidden[side] / EDGE_FADE_PT, 0, 1)
  }
  const blurProps = useAnimatedProps(() => ({ intensity: strength() * BLUR_INTENSITY }))
  const washStyle = useAnimatedStyle(() => ({ opacity: strength() * BLUR_WASH_OPACITY }))
  return (
    // The cover takes the touch, so the board behind it is not tappable. It lies outside the viewport.
    <View
      testID={`board-blur-${side}`}
      style={[styles.cover, side === 'top' ? { top: -height, height } : { bottom: -height, height }]}
    >
      <AnimatedBlurView
        animatedProps={blurProps}
        blurTarget={target}
        blurMethod="dimezisBlurViewSdk31Plus"
        tint={theme.statusBar === 'light' ? 'dark' : 'light'}
        style={styles.fill}
      />
      <Animated.View style={[styles.fill, styles.wash, washStyle]} />
    </View>
  )
}

/** A blur over the board where it runs on above and below the viewport. */
export function BoardBlur({ cover, ...props }: CoverProps & { cover: BlurCover }) {
  return (
    <>
      <Cover side="top" height={cover.top} {...props} />
      <Cover side="bottom" height={cover.bottom} {...props} />
    </>
  )
}
