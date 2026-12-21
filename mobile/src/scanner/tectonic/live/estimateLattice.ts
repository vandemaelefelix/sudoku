/**
 * A cheap per-frame estimate of the lattice inside the live-tracked quad, so the camera dots can sit on the
 * grid crossings (as in the Sudoku scanner). Not the scanner's lattice: no regions, no exact crossings, just rows x cols and where
 * the lines roughly cross.
 *
 * Steps: warp the quad (plus a small margin) to a ~256 px image, adaptive threshold (ink), squeeze the ink mask to STRIPS columns
 * (row profiles) and STRIPS rows (column profiles) with an area resize, pick the cell count whose evenly spaced line positions
 * hit peaks while the midpoints between them stay low, refine each line per strip (so tilted lines from a loose quad still fit),
 * intersect, and map back through the inverse warp. 5 Cv ops on ~60k px; the JS part only reads the small profiles.
 *
 * Worklet rules : helpers above their callers, defaults only literals, no closures made in for-of loops.
 */
import type { Cv, Img, Mat3, Point, Quad } from '@/scanner/tectonic/cv/cv'
import { getPerspectiveTransform, invert3 } from '@/scanner/tectonic/cv/homography'

/** crossings: (rows+1) * (cols+1) [x, y] pairs, row-major, normalised to the frame (0..1, like the quad). confidence 0..1. */
export type LatticeEstimate = { rows: number; cols: number; crossings: Float32Array; confidence: number }

/** Long side of the warped quad, px. */
export const WARP_LONG_SIDE = 256
/** Margin around the quad in the warp, share of the long side: the outer border line must be a whole peak. */
export const WARP_MARGIN = 0.05
/** Profiles per axis (bands across the other axis), for the per-line tilt fit. */
export const STRIPS = 4
export const MIN_CELLS = 2
export const MAX_CELLS = 20
/** A cell narrower than this in the warp cannot be counted reliably. */
const MIN_SPACING = 7
const INK_BLOCK = 15
const INK_C = 4
/** Opening length (warp px) that separates grid lines from digit strokes. */
const OPEN_LENGTH = 15
/** Below this the estimate is null (dots fall back to the outline). */
export const MIN_CONFIDENCE = 0.45
/** Largest line slope (px per px) the strip fit may produce. */
const MAX_SLOPE = 0.15

/** One axis: line positions in warp px (across the axis) as `a + b * (t - centre)`, t along the other axis. */
type AxisLines = { count: number; a: number[]; b: number[]; confidence: number }

function maxAt(p: Float64Array, from: number, to: number): number {
  'worklet'
  let best = Math.max(0, Math.round(from))
  const end = Math.min(p.length - 1, Math.round(to))
  for (let i = best + 1; i <= end; i++) if (p[i]! > p[best]!) best = i
  return best
}

/** Parabolic sub-pixel peak around index i. */
function subPixel(p: Float64Array, i: number): number {
  'worklet'
  if (i <= 0 || i >= p.length - 1) return i
  const l = p[i - 1]!
  const c = p[i]!
  const r = p[i + 1]!
  const den = l - 2 * c + r
  if (!(den < 0)) return i
  const d = (0.5 * (l - r)) / den
  return i + Math.max(-0.5, Math.min(0.5, d))
}

/**
 * Scores n cells between start and start + length: mean(peak at each line) - mean(peak at each midpoint), so n/2 (lines at the
 * midpoints) and 2n (half the "lines" empty) both lose. weakest: the weakest line vs the mean midpoint; from 5 lines on, the
 * second weakest (one line lost to glare or a fold is allowed; a wrong count loses several).
 */
function scoreCount(
  p: Float64Array,
  start: number,
  length: number,
  n: number,
): { score: number; weakest: number; peak: number } {
  'worklet'
  const sp = length / n
  const w = Math.max(1, sp * 0.22)
  let peaks = 0
  let weakest = Infinity
  let second = Infinity
  for (let k = 0; k <= n; k++) {
    const c = start + k * sp
    const v = p[maxAt(p, c - w, c + w)]!
    peaks += v
    if (v < weakest) {
      second = weakest
      weakest = v
    } else if (v < second) second = v
  }
  if (n >= 4) weakest = second
  let mids = 0
  for (let k = 0; k < n; k++) {
    const c = start + (k + 0.5) * sp
    mids += p[maxAt(p, c - w, c + w)]!
  }
  const peak = peaks / (n + 1)
  const mid = mids / n
  return { score: peak - mid, weakest: weakest - mid, peak }
}

/**
 * full: the whole profile across the axis; strips[s]: the same for band s of the other axis (band centre at `centres[s]`);
 * start/length: where the quad's interior lies on the profile. Null when no count is plausible.
 */
function findLines(
  full: Float64Array,
  strips: Float64Array[],
  centres: number[],
  centre: number,
  start: number,
  length: number,
): AxisLines | null {
  'worklet'
  let best = 0
  let bestRank = 0
  let bestScore = 0
  let bestWeakest = 0
  let bestPeak = 0
  for (let n = MIN_CELLS; n <= MAX_CELLS; n++) {
    if (length / n < MIN_SPACING) break
    const s = scoreCount(full, start, length, n)
    // Contrast plus the weakest line: a count that misses lines (2n, or n +- 1) ranks low even when its mean contrast is high.
    const rank = s.score + s.weakest
    if (rank > bestRank) {
      best = n
      bestRank = rank
      bestScore = s.score
      bestWeakest = s.weakest
      bestPeak = s.peak
    }
  }
  if (best === 0 || bestPeak <= 0) return null
  // Contrast of the line peaks over the midpoints, held down by the weakest line (a missing line means a wrong count).
  const confidence = Math.max(0, Math.min(1, (Math.min(bestScore, 2 * bestWeakest) / bestPeak) * 1.25))
  const sp = length / best
  const w = Math.max(1, sp * 0.22)
  const a: number[] = []
  const b: number[] = []
  for (let k = 0; k <= best; k++) {
    const c = start + k * sp
    const g = subPixel(full, maxAt(full, c - w, c + w))
    // Weighted least squares over the strips: pos = a + b * (t - centre).
    let sw = 0
    let st = 0
    let sp2 = 0
    let stt = 0
    let stp = 0
    const floor = full[Math.round(g)]! * 0.5
    for (let s = 0; s < strips.length; s++) {
      const prof = strips[s]!
      const i = maxAt(prof, g - w * 0.75, g + w * 0.75)
      const v = prof[i]!
      if (!(v > floor)) continue
      const t = centres[s]! - centre
      const pos = subPixel(prof, i)
      sw += v
      st += v * t
      sp2 += v * pos
      stt += v * t * t
      stp += v * t * pos
    }
    let slope = 0
    let at = g
    const den = sw * stt - st * st
    if (sw > 0 && den > 1e-9 * sw * sw) {
      slope = Math.max(-MAX_SLOPE, Math.min(MAX_SLOPE, (sw * stp - st * sp2) / den))
      at = (sp2 - slope * st) / sw
    }
    a.push(at)
    b.push(slope)
  }
  return { count: best, a, b, confidence }
}

/** [1, 2, 1] / 4 twice, in place: a thick border that the threshold left hollow (two edges) becomes one peak at its middle. */
function smooth(p: Float64Array): void {
  'worklet'
  const n = p.length
  if (n < 3) return
  for (let pass = 0; pass < 2; pass++) {
    let prev = p[0]!
    for (let i = 1; i < n - 1; i++) {
      const cur = p[i]!
      p[i] = (prev + 2 * cur + p[i + 1]!) / 4
      prev = cur
    }
  }
}

/** The band profiles of a STRIPS-wide (or -tall) area resize: per band, one value per position along the long axis. */
function profiles(small: Img, alongRows: boolean): { full: Float64Array; strips: Float64Array[] } {
  'worklet'
  const n = alongRows ? small.height : small.width
  const full = new Float64Array(n)
  const strips: Float64Array[] = []
  for (let s = 0; s < STRIPS; s++) strips.push(new Float64Array(n))
  for (let i = 0; i < n; i++) {
    let sum = 0
    for (let s = 0; s < STRIPS; s++) {
      const v = alongRows ? small.data[i * STRIPS + s]! : small.data[s * n + i]!
      strips[s]![i] = v
      sum += v
    }
    full[i] = sum / STRIPS
  }
  smooth(full)
  for (let s = 0; s < STRIPS; s++) smooth(strips[s]!)
  return { full, strips }
}

function distance(p: Point, q: Point): number {
  'worklet'
  return Math.hypot(p.x - q.x, p.y - q.y)
}

/**
 * frame: the live detection image (RGB or gray, e.g. the 360x640 resizer output); quad: the tracked grid normalised to it
 * (tl tr br bl). Null when the quad is tiny or the lattice is not clear enough.
 */
export function estimateLattice(cv: Cv, frame: Img, quad: Quad): LatticeEstimate | null {
  'worklet'
  const W = frame.width
  const H = frame.height
  const q: Point[] = [
    { x: quad[0].x * W, y: quad[0].y * H },
    { x: quad[1].x * W, y: quad[1].y * H },
    { x: quad[2].x * W, y: quad[2].y * H },
    { x: quad[3].x * W, y: quad[3].y * H },
  ]
  const qw = (distance(q[0]!, q[1]!) + distance(q[3]!, q[2]!)) / 2
  const qh = (distance(q[0]!, q[3]!) + distance(q[1]!, q[2]!)) / 2
  if (!(qw >= 24 && qh >= 24)) return null
  const scale = WARP_LONG_SIDE / Math.max(qw, qh)
  const iw = Math.round(qw * scale)
  const ih = Math.round(qh * scale)
  const m = Math.round(WARP_LONG_SIDE * WARP_MARGIN)
  const ww = iw + 2 * m
  const wh = ih + 2 * m
  const rect: Point[] = [
    { x: m, y: m },
    { x: m + iw, y: m },
    { x: m + iw, y: m + ih },
    { x: m, y: m + ih },
  ]
  const toWarp = getPerspectiveTransform(q, rect)
  if (toWarp === null) return null
  const back: Mat3 | null = invert3(toWarp)
  if (back === null) return null

  const warped = cv.warpPerspective(frame, toWarp, ww, wh, { border: 'replicate' })
  const gray = warped.channels === 1 ? warped : cv.gray(warped)
  const ink = cv.adaptiveThreshold(gray, INK_BLOCK, INK_C)
  // Row profiles: STRIPS columns, one value per warp row; column profiles: STRIPS rows, one value per warp column.
  // Opening with a short line keeps the long grid lines and drops most digit ink (digits in a row of cells would peak midway).
  // Opening with a short line keeps the long grid lines and drops most digit ink (digits in a row of cells would peak midway).
  const rowP = profiles(
    cv.resize(cv.morphOpen(ink, { width: OPEN_LENGTH, height: 1 }), { width: STRIPS, height: wh }, 'area'),
    true,
  )
  const colP = profiles(
    cv.resize(cv.morphOpen(ink, { width: 1, height: OPEN_LENGTH }), { width: ww, height: STRIPS }, 'area'),
    false,
  )

  const xCentres: number[] = []
  const yCentres: number[] = []
  for (let s = 0; s < STRIPS; s++) {
    xCentres.push(((s + 0.5) * ww) / STRIPS)
    yCentres.push(((s + 0.5) * wh) / STRIPS)
  }
  const rowLines = findLines(rowP.full, rowP.strips, xCentres, ww / 2, m, ih)
  if (rowLines === null) return null
  const colLines = findLines(colP.full, colP.strips, yCentres, wh / 2, m, iw)
  if (colLines === null) return null
  const confidence = Math.min(rowLines.confidence, colLines.confidence)
  if (confidence < MIN_CONFIDENCE) return null

  const rows = rowLines.count
  const cols = colLines.count
  const crossings = new Float32Array((rows + 1) * (cols + 1) * 2)
  const cx = ww / 2
  const cy = wh / 2
  for (let r = 0; r <= rows; r++) {
    const ar = rowLines.a[r]!
    const br = rowLines.b[r]!
    for (let c = 0; c <= cols; c++) {
      const ac = colLines.a[c]!
      const bc = colLines.b[c]!
      // y = ar + br (x - cx) and x = ac + bc (y - cy)
      const x = (ac + bc * (ar - br * cx - cy)) / (1 - bc * br)
      const y = ar + br * (x - cx)
      const w = back[6]! * x + back[7]! * y + back[8]!
      const i = (r * (cols + 1) + c) * 2
      crossings[i] = (back[0]! * x + back[1]! * y + back[2]!) / w / W
      crossings[i + 1] = (back[3]! * x + back[4]! * y + back[5]!) / w / H
    }
  }
  return { rows, cols, crossings, confidence }
}
