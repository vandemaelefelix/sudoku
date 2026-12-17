/**
 * Step 1: lighting normalisation and finding the grid outline (candidate quads) in the photo.
 * Port of `tectonic/scan/outline.py`; Python names in the comments. Plain data and worklets, Cv passed in.
 */
import type { Cv, Img, ImgF, Point } from '@/scanner/tectonic/cv/cv'
import { arcLength, pointPolygonTest, polygonArea } from '@/scanner/tectonic/cv/sample'
import type { Candidate, Shrink, Shrunk } from '@/scanner/tectonic/types'
import type { Settings } from './settings'

export type { Candidate, Shrink, Shrunk }

export const MIN_AREA_FRACTION = 0.01
export const MIN_AREA_SHARE = 0.6
export const NEST_SHARE = 0.3
export const LOOSE_SOLIDITY = 0.85

/** A candidate in detection (`binary`) pixels, before scaling back. */
export type Grid = { quad: Point[]; area: number; contour: Point[] }

/** shrunk: `image` scaled so its long side is `longSide` px (INTER_AREA, fx = fy = scale like Python). Callers must not change the result. */
export function shrunk(cv: Cv, image: Img, longSide: number): Shrunk {
  'worklet'
  const scale = longSide / Math.max(image.width, image.height)
  return { small: cv.resize(image, { fx: scale, fy: scale }, 'area'), scale }
}

/**
 * normalize_lighting: divide each channel by a large blur of itself (the paper's brightness) so shadows and low contrast become
 * even. The blur runs on a 640 px copy; sigma is `sigmaShare` of 640. float32 arithmetic like numpy.
 */
export function normalizeLighting(cv: Cv, image: Img, sigmaShare = 0.04, shrink?: Shrink): Img {
  'worklet'
  const f = Math.fround
  const small = shrink ? shrink(image, 640).small : shrunk(cv, image, 640).small
  const smallF: ImgF = {
    data: Float32Array.from(small.data),
    width: small.width,
    height: small.height,
    channels: small.channels,
  }
  const blurred = cv.gaussianBlur(smallF, 0, sigmaShare * 640)
  const background = cv.resize(blurred, { width: image.width, height: image.height }, 'linear').data
  const src = image.data
  const out = new Uint8Array(src.length)
  for (let i = 0; i < src.length; i++) {
    const v = f(f(src[i]! / f(background[i]! + 1)) * 220)
    out[i] = v <= 0 ? 0 : v >= 255 ? 255 : Math.trunc(v)
  }
  return { data: out, width: image.width, height: image.height, channels: image.channels }
}

/** sharpest_four: the 4 corners of `poly` (n >= 4) with the smallest interior angles, in their original order. */
export function sharpestFour(poly: Point[]): Point[] {
  'worklet'
  const n = poly.length
  const cos: number[] = []
  for (let i = 0; i < n; i++) {
    const p = poly[i]!
    const prev = poly[(i + n - 1) % n]!
    const next = poly[(i + 1) % n]!
    const ax = prev.x - p.x
    const ay = prev.y - p.y
    const bx = next.x - p.x
    const by = next.y - p.y
    cos.push((ax * bx + ay * by) / Math.max(Math.hypot(ax, ay) * Math.hypot(bx, by), 1e-9))
  }
  const order = cos.map((_, i) => i).sort((i, j) => cos[j]! - cos[i]!) // largest cosine = smallest interior angle
  return order
    .slice(0, 4)
    .sort((i, j) => i - j)
    .map((i) => poly[i]!)
}

/**
 * loose_corners: 4 corners of a contour that is not a clean quad (a rotated photo gives a stair-stepped outline): its convex hull,
 * if the contour fills at least 85% of it and the hull simplifies to 4 corners. sharpest: a hull with more corners gives its 4 sharpest.
 */
export function looseCorners(
  cv: Cv,
  contour: Point[],
  area: number,
  epsilon: number,
  sharpest = false,
): Point[] | null {
  'worklet'
  const hull = cv.convexHull(contour)
  if (area < LOOSE_SOLIDITY * polygonArea(hull)) return null
  const corners = cv.approxPolyDP(hull, epsilon * arcLength(hull, true), true)
  if (corners.length === 4) return corners
  return sharpest && corners.length > 4 ? sharpestFour(corners) : null
}

function meanPoint(points: Point[]): Point {
  'worklet'
  let x = 0
  let y = 0
  for (const p of points) {
    x += p.x
    y += p.y
  }
  return { x: x / points.length, y: y / points.length }
}

/**
 * find_grids_nested: convex 4-corner contours of at least 1% of the image, also inside bigger shapes; a shape that contains
 * another candidate of at least 30% of its area is dropped. Largest first. loose / sharpest: see looseCorners.
 */
export function findGridsNested(cv: Cv, binary: Img, s: Settings, loose = false, sharpest = false): Grid[] {
  'worklet'
  const { width: w, height: h } = binary
  const grids: Grid[] = []
  for (const contour of cv.findContours(binary, 'list')) {
    const area = polygonArea(contour)
    if (area < MIN_AREA_FRACTION * w * h) continue
    let corners: Point[] | null = cv.approxPolyDP(contour, s.approxEpsilon * arcLength(contour, true), true)
    if (corners.length !== 4 || !cv.isContourConvex(corners)) {
      corners = loose ? looseCorners(cv, contour, area, s.approxEpsilon, sharpest) : null
      if (corners === null) continue
    }
    grids.push({ quad: corners, area, contour })
  }
  grids.sort((a, b) => b.area - a.area) // stable, like Python's sort
  const containsBigCandidate = (a: Grid) =>
    grids.some(
      (b) =>
        b !== a && NEST_SHARE * a.area <= b.area && b.area < a.area && pointPolygonTest(a.quad, meanPoint(b.quad)) > 0,
    )
  return grids.filter((g) => !containsBigCandidate(g))
}

export function centreDistance(quad: Point[], w: number, h: number): number {
  'worklet'
  const c = meanPoint(quad)
  return Math.hypot(c.x / w - 0.5, ((c.y / h - 0.5) * h) / w)
}

/** ranked_grids: the notebook's choice first, then the other big ones by centre distance, then the rest by area. */
export function rankedGrids<G extends { quad: Point[]; area: number }>(grids: G[], w: number, h: number): G[] {
  'worklet'
  if (grids.length === 0) return []
  const largest = Math.max(...grids.map((g) => g.area))
  const big = grids.filter((g) => g.area >= MIN_AREA_SHARE * largest)
  const dist = new Map(big.map((g) => [g, centreDistance(g.quad, w, h)] as const))
  big.sort((a, b) => dist.get(a)! - dist.get(b)!)
  return [...big, ...grids.filter((g) => !dist.has(g))]
}

/** choose_grid: of the candidates with at least 60% of the largest area, the one closest to the centre. */
export function chooseGrid<G extends { quad: Point[]; area: number }>(grids: G[], w: number, h: number): G | null {
  'worklet'
  return rankedGrids(grids, w, h)[0] ?? null
}

/**
 * find_quads: ranked candidate quads in full-resolution pixels. loose: also almost-convex outlines (their hull); sharpest (with
 * loose): also the 4 sharpest corners of a hull with more corners (scan_image's fallback when nothing else is found).
 * `shrink` lets the caller share one shrunk copy per (photo, size).
 */
export function findQuads(
  cv: Cv,
  image: Img,
  s: Settings,
  loose = false,
  shrink?: Shrink,
  sharpest = false,
): Candidate[] {
  'worklet'
  const { small, scale } = shrink ? shrink(image, s.detectLongSide) : shrunk(cv, image, s.detectLongSide)
  const gray = cv.gaussianBlur(cv.gray(small), s.blurSize, 0)
  const binary = cv.adaptiveThreshold(gray, s.thresholdBlock, s.thresholdC)
  const { width: w, height: h } = binary
  const scaled = (points: Point[]) => points.map((p) => ({ x: p.x / scale, y: p.y / scale }))
  return rankedGrids(findGridsNested(cv, binary, s, loose, sharpest), w, h).map((g) => ({
    quad: scaled(g.quad),
    share: g.area / (w * h),
    contour: scaled(g.contour),
  }))
}
