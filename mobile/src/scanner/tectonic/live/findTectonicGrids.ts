import type { Cv, Img, Point } from '@/scanner/tectonic/cv/cv'
import { type GridDetection, toGridDetection } from '@/scanner/quad'

/** The settings of the finder. SUDOKU_FINDER holds the values of the Sudoku scan. */
export type FinderSettings = {
  blur: number
  block: number
  c: number
  /** The largest distance between a contour and its polygon, as a share of the contour length. */
  epsilon: number
  /** A contour with other than 4 corners is also tried through its convex hull, with these larger epsilons. */
  hullEpsilons: readonly number[]
  /** The least share of the frame that the grid covers. */
  minArea: number
  /** 'list' also finds a grid inside a bigger outline, such as the page. */
  mode: 'external' | 'list'
}

export const SUDOKU_FINDER: FinderSettings = {
  blur: 5,
  block: 11,
  c: 2,
  epsilon: 0.02,
  hullEpsilons: [],
  minArea: 0.1,
  mode: 'external',
}

/** Measured on the 52 research photos at 360 x 640: it finds the grid in 38 of 51 labelled photos, the Sudoku settings in 29. */
export const TECTONIC_FINDER: FinderSettings = {
  blur: 5,
  block: 11,
  c: 2,
  epsilon: 0.02,
  hullEpsilons: [0.03, 0.045, 0.06],
  minArea: 0.1,
  mode: 'list',
}

function area(points: Point[]): number {
  'worklet'
  let twice = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!
    const b = points[(i + 1) % points.length]!
    twice += a.x * b.y - b.x * a.y
  }
  return Math.abs(twice) / 2
}

function perimeter(points: Point[]): number {
  'worklet'
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!
    const b = points[(i + 1) % points.length]!
    sum += Math.hypot(b.x - a.x, b.y - a.y)
  }
  return sum
}

function fourCorners(cv: Cv, contour: Point[], s: FinderSettings): Point[] | null {
  'worklet'
  const length = perimeter(contour)
  const direct = cv.approxPolyDP(contour, s.epsilon * length, true)
  if (direct.length === 4) return direct
  if (s.hullEpsilons.length === 0) return null
  const hull = cv.convexHull(contour)
  const hullLength = perimeter(hull)
  for (const epsilon of s.hullEpsilons) {
    const corners = cv.approxPolyDP(hull, epsilon * hullLength, true)
    if (corners.length === 4) return corners
  }
  return null
}

/**
 * pixels: interleaved RGB, width x height. The plausible 4-corner grids of the frame, the largest first. The Sudoku finder
 * wants one clean contour of 4 corners. A Tectonic grid has a thin outer line that walls and digits touch. This finder fits 4 corners
 * to the convex hull of a contour too, and also searches the contours inside a larger outline, such as the page.
 */
export function findTectonicGrids(
  cv: Cv,
  pixels: Uint8Array,
  width: number,
  height: number,
  s: FinderSettings = TECTONIC_FINDER,
): GridDetection[] {
  'worklet'
  const gray = cv.gray({ data: pixels, width, height, channels: 3 })
  const ink: Img = cv.adaptiveThreshold(cv.gaussianBlur(gray, s.blur, 0), s.block, s.c)
  const found: { quad: GridDetection; area: number }[] = []
  for (const contour of cv.findContours(ink, s.mode)) {
    const size = area(contour)
    if (size < s.minArea * width * height) continue
    const corners = fourCorners(cv, contour, s)
    if (corners === null) continue
    const detection = toGridDetection(corners, width, height, s.minArea)
    if (detection !== null) found.push({ quad: detection, area: size })
  }
  found.sort((a, b) => b.area - a.area)
  return found.map((f) => f.quad)
}
