import {
  Canvas,
  ClipOp,
  FillType,
  Picture,
  Skia,
  TileMode,
  createPicture,
  type SkCanvas,
  type SkPath,
} from '@shopify/react-native-skia'
import { useMemo } from 'react'
import { PixelRatio, StyleSheet } from 'react-native'
import { type SharedValue, useDerivedValue } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import type { Theme } from '@/theme/theme.types'
import { drawGridLines, gridLineStyle } from '@/scan/utils/correction.utils'
import type { CaptureSession } from '@/scan/hooks/useCaptureSession'
import { SHIMMER_PEAK, SHIMMER_WIDTH } from '@/scan/constants/transition.constants'
import { insetUnit, photoMatrix } from '@/scan/utils/transition.utils'
import type { Quad, ViewSize } from '@/utils/geometry.utils'
import { unitToQuad } from '@/utils/homography.utils'
import { type EffectLattice, SUDOKU_LATTICE } from '@/scan/effects/common/lattice'

function addQuad(path: SkPath, quad: Quad): SkPath {
  'worklet'
  return path
    .moveTo(quad[0].x, quad[0].y)
    .lineTo(quad[1].x, quad[1].y)
    .lineTo(quad[2].x, quad[2].y)
    .lineTo(quad[3].x, quad[3].y)
    .close()
}

/**
 * The shimmer: a soft band of the accent colour that crosses the grid from the top left to the bottom right. It is clipped to the
 * grid. level: 0..1, the strength. phase: 0..1, the place of the band on its way. rgb: the accent colour, as numbers 0..1.
 */
function drawShimmer(
  canvas: SkCanvas,
  paint: ReturnType<typeof Skia.Paint>,
  grid: Quad,
  level: number,
  phase: number,
  rgb: readonly number[],
) {
  'worklet'
  const xs = grid.map((point) => point.x)
  const ys = grid.map((point) => point.y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  const width = Math.max(...xs) - left
  const height = Math.max(...ys) - top
  // The band starts and ends beyond the grid, so it enters and leaves without a visible edge.
  const centre = -SHIMMER_WIDTH + phase * (1 + 2 * SHIMMER_WIDTH)
  const at = (t: number) => ({ x: left + width * t, y: top + height * t })
  const shader = Skia.Shader.MakeLinearGradient(
    at(centre - SHIMMER_WIDTH / 2),
    at(centre + SHIMMER_WIDTH / 2),
    [
      Float32Array.of(rgb[0]!, rgb[1]!, rgb[2]!, 0),
      Float32Array.of(rgb[0]!, rgb[1]!, rgb[2]!, 1),
      Float32Array.of(rgb[0]!, rgb[1]!, rgb[2]!, 0),
    ],
    [0, 0.5, 1],
    TileMode.Clamp,
  )
  paint.setShader(shader)
  paint.setAlphaf(level * SHIMMER_PEAK)
  canvas.save()
  canvas.clipPath(addQuad(Skia.Path.Make(), grid), ClipOp.Intersect, true)
  canvas.drawRect(Skia.XYWHRect(left, top, width, height), paint)
  canvas.restore()
}

/** Runs on the JS thread. A picture records a copy of a paint at each draw call, so one paint per layer is enough. */
function makePaints(theme: Theme) {
  const photo = Skia.Paint()
  const background = Skia.Paint()
  background.setColor(Skia.Color(theme.colors.background))
  const cells = Skia.Paint()
  cells.setColor(Skia.Color(theme.components.cell.fill))
  const lines = Skia.Paint()
  lines.setAntiAlias(true)
  const layer = Skia.Paint()
  const shimmer = Skia.Paint()
  const accent = Skia.Color(theme.colors.accent)
  return { photo, background, cells, lines, layer, shimmer, accent: [accent[0]!, accent[1]!, accent[2]!] }
}

/**
 * The layers under the dots: the photo, the background and the cell area with its grid lines, in the colours of the theme.
 * session: the capture session. It gives the moving grid, the upright photo (its owner sets it to null on the UI thread before it
 * disposes the image), the grid at lock-on and the cross-fade flag. In the cross-fade the photo stays in place under the preview
 * cover mapping and every layer fades (Reduce Motion).
 * view: the size of the camera view in points. side: the side of the grid square of the correction screen, in points.
 * lattice: the lines to draw. The default is the sudoku grid.
 */
export function TransitionCanvas({
  session,
  view,
  side,
  gridHeight = side,
  lattice = SUDOKU_LATTICE,
}: {
  session: Pick<CaptureSession, 'captureFrame' | 'image' | 'quad' | 'crossFade' | 'shimmer'>
  view: SharedValue<ViewSize>
  side: number
  /** The height of the grid in points. The Sudoku grid is square, so it leaves this out. */
  gridHeight?: number
  lattice?: EffectLattice
}) {
  const { captureFrame: capture, image, quad: locked, crossFade, shimmer } = session
  const { theme } = useUnistyles()
  // New paints and line colours on a theme change remake the derived picture (ADR-015, point 10).
  const paints = useMemo(() => makePaints(theme), [theme])
  const gridLines = gridLineStyle(theme, side, lattice.cols, PixelRatio.get())
  // The correction board draws its lines this far inside the grid square, so the last frame matches it.
  const lineInset = gridLines.frameWidth / 2

  const picture = useDerivedValue(() => {
    const frame = capture.value
    const size = view.value
    const shown = image.value
    const wait = shimmer.value
    return createPicture((canvas: SkCanvas) => {
      'worklet'
      if (frame == null) return
      const { quad, grid, channels } = frame
      if (shown != null && channels.photo > 0) {
        paints.photo.setAlphaf(channels.photo)
        const width = shown.width()
        const height = shown.height()
        if (crossFade || locked == null) {
          // The preview cover mapping (previewMapping.ts): the photo has the field of view of the frames.
          const scale = Math.max(size.width / width, size.height / height)
          const dest = Skia.XYWHRect(
            (size.width - width * scale) / 2,
            (size.height - height * scale) / 2,
            width * scale,
            height * scale,
          )
          canvas.drawImageRect(shown, Skia.XYWHRect(0, 0, width, height), dest, paints.photo)
        } else {
          const matrix = photoMatrix(width, height, locked, quad)
          if (matrix != null) {
            canvas.save()
            canvas.concat(matrix)
            canvas.drawImage(shown, 0, 0, paints.photo)
            canvas.restore()
          }
        }
      }
      if (channels.dim > 0) {
        // The warp keeps a hole for the grid, so only the grid of the photo shows on the background.
        const path = Skia.Path.Make()
          .moveTo(0, 0)
          .lineTo(size.width, 0)
          .lineTo(size.width, size.height)
          .lineTo(0, size.height)
          .close()
        if (!crossFade) addQuad(path, grid).setFillType(FillType.EvenOdd)
        paints.background.setAlphaf(channels.dim)
        canvas.drawPath(path, paints.background)
      }
      if (channels.cells > 0) {
        paints.cells.setAlphaf(channels.cells)
        canvas.drawPath(addQuad(Skia.Path.Make(), grid), paints.cells)
      }
      const m = unitToQuad(grid)
      if (m != null && channels.lines > 0) {
        const lines = insetUnit(m, lineInset, side, gridHeight)
        if (crossFade) {
          paints.layer.setAlphaf(channels.lines)
          canvas.saveLayer(paints.layer)
          drawGridLines(canvas, paints.lines, lines, 1, gridLines, lattice)
          canvas.restore()
        } else {
          drawGridLines(canvas, paints.lines, lines, channels.lines, gridLines, lattice)
        }
      }
      if (wait.level > 0) drawShimmer(canvas, paints.shimmer, grid, wait.level, wait.phase, paints.accent)
    })
  })

  return (
    <Canvas testID="transition-canvas" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  )
}
