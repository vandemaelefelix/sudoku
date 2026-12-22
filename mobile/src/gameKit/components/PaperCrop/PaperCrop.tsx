import { Canvas, Image as SkiaImage, type SkImage } from '@shopify/react-native-skia'
import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import { useSharedValue, withTiming } from 'react-native-reanimated'
import { easeOut } from '@/utils/motion.utils'
import { CROP_SIDE, FAR_OPACITY, PAN_MS } from './PaperCrop.constants'
import { styles } from './PaperCrop.styles'

/** A dot on the frame. x, y: 0 to 1 across the frame. */
export type CropMark = { x: number; y: number }

const CORNERS: readonly CropMark[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
]

type PaperCropProps = {
  /** A straightened grid of `cols` x `rows` equal cells. Without it, the frame shows an empty square. */
  image: SkImage | undefined
  cols: number
  rows: number
  /** The top-left corner of the window, in cells from the top-left of the grid. It may lie partly outside the grid. */
  at: { x: number; y: number }
  /** The cells that the window shows across its side. 1: one cell fills the frame. */
  span?: number
  /** The dots on the frame. They default to the 4 corners. */
  marks?: readonly CropMark[]
  label: string
  /** Pan the crop across the photo to a new place. False: the crop jumps. */
  animate?: boolean
  testID?: string
}

/** Points: the offset of the grid image that puts the window in the frame. */
function offsetOf(at: { x: number; y: number }, span: number) {
  const cell = CROP_SIDE / span
  return { x: -at.x * cell, y: -at.y * cell }
}

/** A window on the scanned paper, cut from the straightened grid and framed by dots: one paper cell, or the place of an edge. */
export function PaperCrop({
  image,
  cols,
  rows,
  at,
  span = 1,
  marks = CORNERS,
  label,
  animate = false,
  testID = 'paper-crop',
}: PaperCropProps) {
  const cell = CROP_SIDE / span
  const start = offsetOf(at, span)
  const x = useSharedValue(start.x)
  const y = useSharedValue(start.y)
  const opacity = useSharedValue(1)
  const shown = useRef({ at, span })

  useEffect(() => {
    const from = shown.current
    shown.current = { at, span }
    if (from.at.x === at.x && from.at.y === at.y && from.span === span) return
    const to = offsetOf(at, span)
    // A new span rescales the image, so the crop jumps instead of panning.
    if (!animate || from.span !== span) {
      x.set(to.x)
      y.set(to.y)
      opacity.set(1)
      return
    }
    const moveX = at.x - from.at.x
    const moveY = at.y - from.at.y
    // The pan always starts one window back along the move. For a neighbour that is the old place. A far jump stays a short
    // pan and fades in, so the crop never sweeps across the whole photo.
    x.set(to.x + Math.sign(moveX) * CROP_SIDE)
    y.set(to.y + Math.sign(moveY) * CROP_SIDE)
    const timing = { duration: PAN_MS, easing: easeOut }
    x.set(withTiming(to.x, timing))
    y.set(withTiming(to.y, timing))
    if (Math.max(Math.abs(moveX), Math.abs(moveY)) > span) {
      opacity.set(FAR_OPACITY)
      opacity.set(withTiming(1, timing))
    }
  }, [at, span, animate, x, y, opacity])

  return (
    <View testID={testID} style={styles.frame}>
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.crop}>
        {image && (
          <Canvas style={styles.crop}>
            <SkiaImage
              image={image}
              x={x}
              y={y}
              width={cols * cell}
              height={rows * cell}
              fit="fill"
              opacity={opacity}
            />
          </Canvas>
        )}
      </View>
      {marks.map((mark) => (
        <View
          key={`${mark.x}-${mark.y}`}
          pointerEvents="none"
          style={[styles.dot, { left: mark.x * CROP_SIDE, top: mark.y * CROP_SIDE }]}
        />
      ))}
    </View>
  )
}
