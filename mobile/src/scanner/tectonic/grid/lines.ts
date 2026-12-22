/**
 * Steps 3-4: ink mask, grid-line isolation (tilted openings) and trimming to the outer border.
 * Port of the Python scanner's line step. Images are RGB(A); Python's are BGR, same gray.
 */
import type { Cv, Img, Kernel, Point } from '@/scanner/tectonic/cv/cv'
import { roundHalfEven } from '@/scanner/tectonic/cv/sample'
import type { TrimBox } from '@/scanner/tectonic/types'
import type { Settings } from './settings'

export type { TrimBox }

export const LINE_KERNEL_SHARE = 0.08
/** range(-20, 21, 3): -20, -17, ..., 19 (no 0). */
export const TILT_ANGLES: readonly number[] = Array.from({ length: 14 }, (_, i) => -20 + 3 * i)
export const LINE_SCALE = 2
export const TRIM_BLOCK = 101
export const TRIM_C = 25
export const TRIM_COVER = 0.15
export const TRIM_MARGIN = 0.02
export const TRIM_MAX_CUT = 0.1
export const TRIM_TOL = 0.005
export const TRIM_BINS = 40
export const TRIM_INSIDE = 0.25

/** The two Settings fields ink_mask reads. */
export type InkSettings = Pick<Settings, 'inkBlock' | 'inkC'>

/** Adaptive-threshold ink mask of a flat RGB(A) image (255 = ink). */
export function inkMask(cv: Cv, image: Img, s: InkSettings): Img {
  'worklet'
  return cv.adaptiveThreshold(cv.gaussianBlur(cv.gray(image), 5, 0), s.inkBlock, s.inkC)
}

/** cv2.line(canvas, p0, p1, 1, 1) (LINE_8): OpenCV's 8-connected LineIterator, left to right. */
function drawLine8(data: Uint8Array, size: number, x0: number, y0: number, x1: number, y1: number): void {
  'worklet'
  if (x1 < x0) {
    const tx = x0
    const ty = y0
    x0 = x1
    y0 = y1
    x1 = tx
    y1 = ty
  }
  let dx = x1 - x0
  let dy = y1 - y0
  let stepX = 1 // pixel step along the major axis (as an index offset)
  let stepY = size
  if (dy < 0) {
    dy = -dy
    stepY = -size
  }
  let major = stepX
  let minor = stepY
  if (dy > dx) {
    const t = dx
    dx = dy
    dy = t
    major = stepY
    minor = stepX
  }
  // OpenCV: err = dx - 2dy; each step: mask = err < 0; err += -2dy + (2dx & mask); ptr += major + (minor & mask)
  // (its plusStep is the minor step and minusStep the major one)
  let err = dx - (dy + dy)
  let ptr = y0 * size + x0
  for (let i = 0; i <= dx; i++) {
    data[ptr] = 1
    const neg = err < 0
    err += -(dy + dy) + (neg ? dx + dx : 0)
    ptr += major + (neg ? minor : 0)
  }
}

/** A 1 px wide line of `length` px, tilted by `angle` degrees away from horizontal (or from vertical). */
export function lineKernel(length: number, angle: number, horizontal: boolean): Kernel {
  'worklet'
  if (angle === 0) return horizontal ? { width: length, height: 1 } : { width: 1, height: length }
  const size = length | 1
  const data = new Uint8Array(size * size)
  const theta = angle * (Math.PI / 180) // np.deg2rad
  const dx = horizontal ? Math.cos(theta) : Math.sin(theta)
  const dy = horizontal ? Math.sin(theta) : Math.cos(theta)
  const centre = Math.floor(size / 2)
  const half = (length - 1) / 2
  drawLine8(
    data,
    size,
    roundHalfEven(centre - dx * half),
    roundHalfEven(centre - dy * half),
    roundHalfEven(centre + dx * half),
    roundHalfEven(centre + dy * half),
  )
  return { width: size, height: size, data }
}

export type IsolateOptions = { minLength?: number; length?: number; join?: number; angles?: readonly number[] }

/** Keep long strokes in both directions, also tilted by `angles` degrees (default TILT_ANGLES; opening with rotated line kernels,
 * half size). The kernel is `length` px (full size) when given, else LINE_KERNEL_SHARE of the image side and at least `minLength`
 * px. `join` > 0 first bridges gaps of up to `join` px along each axis (dashed or faint thin lines). */
export function isolateLinesTilted(cv: Cv, ink: Img, options: IsolateOptions = {}): Img {
  'worklet'
  const minLength = options.minLength ?? 0
  const fixed = options.length
  const join = options.join ?? 0
  const angles = options.angles ?? TILT_ANGLES
  if (join) ink = cv.or(cv.morphClose(ink, { width: join, height: 1 }), cv.morphClose(ink, { width: 1, height: join }))
  const small = cv.threshold(cv.resize(ink, { fx: 1 / LINE_SCALE, fy: 1 / LINE_SCALE }, 'area'), 64)
  let kept: Img | null = null
  for (const horizontal of [true, false]) {
    const side = horizontal ? small.width : small.height
    const length =
      fixed === undefined
        ? Math.max(Math.trunc(side * LINE_KERNEL_SHARE), Math.trunc(minLength / LINE_SCALE))
        : Math.max(1, Math.trunc(fixed / LINE_SCALE))
    for (const angle of angles) {
      const opened = cv.morphOpen(small, lineKernel(length, angle, horizontal))
      kept = kept === null ? opened : cv.or(kept, opened)
    }
  }
  return cv.resize(kept ?? small, { width: ink.width, height: ink.height }, 'nearest')
}

/** The closed polygon `pts` with a point at least every `step` px. Emulates numpy on the float32 contour Python passes:
 * segment lengths in float32, the points themselves in float64. */
export function dense(pts: Point[], step = 2.0): Point[] {
  'worklet'
  const f = Math.fround
  const out: Point[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!
    const b = pts[(i + 1) % pts.length]!
    const ax = f(a.x)
    const ay = f(a.y)
    const dx = f(f(b.x) - ax)
    const dy = f(f(b.y) - ay)
    const norm = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))))
    const n = Math.max(Math.ceil(f(norm / step)), 1)
    for (let k = 0; k < n; k++) out.push({ x: ax + (dx * k) / n, y: ay + (dy * k) / n })
  }
  return out
}

/** The contour's outermost coordinate on one side, per bin along that side: axis 1 = top/bottom (y per x bin), axis 0 =
 * left/right (x per y bin); outerMax for bottom/right. Empty bins are left out. */
export function sideProfile(pts: Point[], axis: 0 | 1, outerMax: boolean): number[] {
  'worklet'
  const along = (p: Point) => (axis === 1 ? p.x : p.y)
  const across = (p: Point) => (axis === 1 ? p.y : p.x)
  let lo = Infinity
  let hi = -Infinity
  for (const p of pts) {
    lo = Math.min(lo, along(p))
    hi = Math.max(hi, along(p))
  }
  // np.linspace(lo, hi, TRIM_BINS + 1): i * step + lo, the last edge exactly hi
  const delta = hi - lo
  const stepSize = delta / TRIM_BINS
  const edges: number[] = []
  for (let i = 0; i <= TRIM_BINS; i++) edges.push(stepSize === 0 ? (i / TRIM_BINS) * delta + lo : i * stepSize + lo)
  edges[TRIM_BINS] = hi
  const prof: number[] = Array.from({ length: TRIM_BINS }, () => NaN)
  for (const p of pts) {
    const v = along(p)
    let k = 0 // searchsorted(edges, v, 'right') = number of edges <= v
    while (k <= TRIM_BINS && edges[k]! <= v) k++
    const bin = Math.min(Math.max(k - 1, 0), TRIM_BINS - 1)
    const c = across(p)
    const cur = prof[bin]!
    if (Number.isNaN(cur) || (outerMax ? c > cur : c < cur)) prof[bin] = c
  }
  return prof.filter((v) => !Number.isNaN(v))
}

/** Widen the cut of a `width` x `height` image to the contour `pts` (flat px) where the cut crosses it: part of the contour's
 * side lies past the cut (by more than TRIM_TOL) and at least TRIM_INSIDE of it lies inside. A contour side wholly past the cut
 * (a page frame around the border) leaves the cut alone. */
export function widenToContour(width: number, height: number, box: TrimBox, pts: Point[]): TrimBox {
  'worklet'
  const mh = Math.trunc(TRIM_MARGIN * height)
  const mw = Math.trunc(TRIM_MARGIN * width)
  const out = { ...box }
  const sides: [keyof TrimBox, 0 | 1, boolean, number, number][] = [
    ['top', 1, false, height, mh],
    ['left', 0, false, width, mw],
    ['bottom', 1, true, height, mh],
    ['right', 0, true, width, mw],
  ]
  for (const [key, axis, outerMax, size, margin] of sides) {
    const cut = box[key]
    const prof = sideProfile(pts, axis, outerMax)
    if (!prof.length) continue
    let pastMax = -Infinity
    let inside = 0
    for (const v of prof) {
      const past = outerMax ? v - cut : cut - v
      pastMax = Math.max(pastMax, past)
      if (past <= 0) inside++
    }
    if (pastMax <= TRIM_TOL * size || inside / prof.length < TRIM_INSIDE) continue
    out[key] = outerMax
      ? Math.min(Math.ceil(Math.max(...prof)) + margin + 1, size)
      : Math.max(Math.floor(Math.min(...prof)) - margin, 0)
  }
  return out
}

/** Rows [top, bottom) x columns [left, right) of `image`. */
export function crop(image: Img, box: TrimBox): Img {
  'worklet'
  const { channels } = image
  const width = box.right - box.left
  const height = box.bottom - box.top
  const data = new Uint8Array(width * height * channels)
  const rowLen = width * channels
  for (let y = 0; y < height; y++) {
    const from = ((box.top + y) * image.width + box.left) * channels
    data.set(image.data.subarray(from, from + rowLen), y * rowLen)
  }
  return { data, width, height, channels }
}

/** The first and last index whose line sum covers enough of the other side: the thick border. */
function coverSpan(sums: Float64Array, other: number, n: number): [number, number] {
  'worklet'
  let first = -1
  let last = -1
  for (let i = 0; i < n; i++) {
    if (sums[i]! / 255 / other >= TRIM_COVER) {
      if (first < 0) first = i
      last = i
    }
  }
  if (first < 0) return [0, n - 1]
  return [first <= TRIM_MAX_CUT * n ? first : 0, last >= (1 - TRIM_MAX_CUT) * n ? last : n - 1]
}

/** The cut at the thick outer border of the padded flat image, before cropping (see trimToBorder). */
export function trimBox(cv: Cv, flat: Img, contour?: Point[] | null): TrimBox {
  'worklet'
  const w = flat.width
  const h = flat.height
  const dark = cv.adaptiveThreshold(cv.gaussianBlur(cv.gray(flat), 5, 0), TRIM_BLOCK, TRIM_C)
  const strokes = isolateLinesTilted(cv, dark)
  const rowSum = cv.sums(strokes, 1) // integer sums: exact in any order
  const colSum = cv.sums(strokes, 0)
  let [top, bottom] = coverSpan(rowSum, w, h)
  let [left, right] = coverSpan(colSum, h, w)
  const mh = Math.trunc(TRIM_MARGIN * h)
  const mw = Math.trunc(TRIM_MARGIN * w)
  top = Math.max(top - mh, 0)
  left = Math.max(left - mw, 0)
  bottom = Math.min(bottom + mh + 1, h)
  right = Math.min(right + mw + 1, w)
  const box = { top, left, bottom, right }
  return contour ? widenToContour(w, h, box, dense(contour)) : box
}

/** Cut the flattened image at the thick outer border. With the grid's outline `contour` (flat px) a side where the straight cut
 * crosses the contour moves out to the contour plus TRIM_MARGIN (a bent page bulges past the straight border line). The box maps
 * points back: flat = padded - (left, top). */
export function trimToBorder(cv: Cv, flat: Img, contour?: Point[] | null): { image: Img; box: TrimBox } {
  'worklet'
  const box = trimBox(cv, flat, contour)
  return { image: crop(flat, box), box }
}
