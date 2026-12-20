/**
 * Step 2: order the outline corners and warp the grid to a straight-on view. Port of `tectonic/scan/flatten.py`.
 * Python does the corner maths on float32 arrays (numpy 2 keeps Python scalars weak), so this file rounds with Math.fround at the
 * same steps: the output size comes from round(1600 / aspect) and the canvas growth from ceil(), where one ulp can matter.
 */
import type { Cv, Img, Mat3, Point } from '@/scanner/tectonic/cv/cv'
import { getPerspectiveTransform, multiply3 } from '@/scanner/tectonic/cv/homography'
import { roundHalfEven } from '@/scanner/tectonic/cv/sample'
import type { Flat } from '@/scanner/tectonic/types'

export type { Flat }

export const OUTPUT_LONG_SIDE = 1600
export const OUTLINE_MARGIN = 0.02 // flattenPadded with a contour: free space around the warped outline, share of the long side

/** float32 mean of 4 corners (numpy: sequential float32 sum, then / 4). */
function centreOf(q: Point[]): Point {
  'worklet'
  const f = Math.fround
  return {
    x: f(f(f(f(q[0]!.x + q[1]!.x) + q[2]!.x) + q[3]!.x) / 4),
    y: f(f(f(f(q[0]!.y + q[1]!.y) + q[2]!.y) + q[3]!.y) / 4),
  }
}

/** float32 np.linalg.norm of (dx, dy). */
function norm32(dx: number, dy: number): number {
  'worklet'
  const f = Math.fround
  return f(Math.sqrt(f(f(dx * dx) + f(dy * dy))))
}

/**
 * order_corners: top-left, top-right, bottom-right, bottom-left for any rotation: go round the centre clockwise (y down), then
 * start at the corner whose edge to the next one points most to the right (the top edge). float32 points, like Python.
 */
export function orderCorners(quad: Point[]): Point[] {
  'worklet'
  const f = Math.fround
  const q = quad.slice(0, 4).map((p) => ({ x: f(p.x), y: f(p.y) }))
  const c = centreOf(q)
  const angle = q.map((p) => Math.atan2(f(p.y - c.y), f(p.x - c.x)))
  const sorted = [0, 1, 2, 3].sort((i, j) => angle[i]! - angle[j]!).map((i) => q[i]!)
  let start = 0
  let best = -Infinity
  for (let i = 0; i < 4; i++) {
    const a = sorted[i]!
    const b = sorted[(i + 1) % 4]!
    const dx = f(b.x - a.x)
    const v = f(dx / Math.max(norm32(dx, f(b.y - a.y)), f(1e-6)))
    if (v > best) {
      best = v
      start = i
    }
  }
  return [0, 1, 2, 3].map((i) => sorted[(i + start) % 4]!)
}

/** flatten: warp `quad` (corners in `image` pixels) to a straight-on rectangle with long side `longSideArg` (default OUTPUT_LONG_SIDE). */
export function flatten(cv: Cv, image: Img, quad: Point[], aspect?: number, longSideArg?: number): Flat {
  'worklet'
  // no `= OUTPUT_LONG_SIDE` default: worklet defaults cannot see captured constants (test/worklets.test.ts)
  const longSide = longSideArg ?? OUTPUT_LONG_SIDE
  const f = Math.fround
  const corners = orderCorners(quad)
  const [tl, tr, br, bl] = corners as [Point, Point, Point, Point]
  let a = aspect
  if (a === undefined) {
    const width = f(f(norm32(f(tr.x - tl.x), f(tr.y - tl.y)) + norm32(f(br.x - bl.x), f(br.y - bl.y))) / 2)
    const height = f(f(norm32(f(bl.x - tl.x), f(bl.y - tl.y)) + norm32(f(br.x - tr.x), f(br.y - tr.y))) / 2)
    a = f(width / height)
  }
  const outW = a >= 1 ? longSide : roundHalfEven(f(longSide * a))
  const outH = a >= 1 ? roundHalfEven(f(longSide / a)) : longSide
  const target = [
    { x: 0, y: 0 },
    { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 },
    { x: 0, y: outH - 1 },
  ]
  const matrix = getPerspectiveTransform(corners, target)
  if (matrix === null) throw new Error('flatten: degenerate quad')
  return { image: cv.warpPerspective(image, matrix, outW, outH), matrix }
}

/** cv2.perspectiveTransform of float32 points with `m` cast to float32 (OpenCV computes in double, stores float32). */
export function perspectiveTransform32(matrix: Mat3, points: Point[]): Point[] {
  'worklet'
  const f = Math.fround
  const m = matrix.map(f)
  return points.map((p) => {
    const x = f(p.x)
    const y = f(p.y)
    let w = m[6]! * x + m[7]! * y + m[8]!
    w = Math.abs(w) > 1.1920929e-7 ? 1 / w : 0
    return { x: f((m[0]! * x + m[1]! * y + m[2]!) * w), y: f((m[3]! * x + m[4]! * y + m[5]!) * w) }
  })
}

/**
 * flatten_padded:flatten `quad` grown by `pad` around its centre. With the outline `contour` (`image` pixels) the canvas then
 * grows on each side so the whole warped contour fits plus OUTLINE_MARGIN (a bent border bulges past the 4 corners); each side
 * grows by at most the long side. The warp is only shifted, so `matrix` still maps `image` to the returned image.
 */
export function flattenPadded(
  cv: Cv,
  image: Img,
  quad: Point[],
  pad: number,
  contour?: Point[],
  longSide?: number,
): Flat {
  'worklet'
  const f = Math.fround
  const corners = orderCorners(quad)
  const c = centreOf(corners)
  const k = f(1 + pad)
  const grown = corners.map((p) => ({ x: f(c.x + f(f(p.x - c.x) * k)), y: f(c.y + f(f(p.y - c.y) * k)) }))
  const flat = flatten(cv, image, grown, undefined, longSide)
  if (contour === undefined || contour.length === 0) return flat
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const { x: u, y: v } of perspectiveTransform32(flat.matrix, contour)) {
    if (u < minX) minX = u
    if (u > maxX) maxX = u
    if (v < minY) minY = v
    if (v > maxY) maxY = v
  }
  const { width: w, height: h } = flat.image
  const long = Math.max(h, w)
  const margin = f(OUTLINE_MARGIN * long)
  const grow = [f(margin - minX), f(margin - minY), f(f(maxX + margin) - w), f(f(maxY + margin) - h)].map((g) =>
    Math.max(0, g),
  )
  if (Math.max(...grow) < 1) return flat
  const [left, top, right, bottom] = grow.map((g) => Math.min(Math.ceil(g), long)) as [number, number, number, number]
  const matrix = multiply3([1, 0, left, 0, 1, top, 0, 0, 1], flat.matrix)
  return { image: cv.warpPerspective(image, matrix, w + left + right, h + top + bottom), matrix }
}
