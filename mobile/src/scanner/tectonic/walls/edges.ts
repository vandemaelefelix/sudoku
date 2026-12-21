/**
 * The width of the line on every edge between two neighbouring cells. A wall is a thick edge.
 * The widths are in px of the flat image. The grid has rows * (cols - 1) vertical and (rows - 1) * cols horizontal edges.
 */
import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import { percentile, percentileNative } from '@/scanner/tectonic/cv/sample'
import { TILT_ANGLES, inkMask, isolateLinesTilted } from '@/scanner/tectonic/grid/lines'
import type { Settings } from '@/scanner/tectonic/grid/settings'

/** The part of the lattice the wall step needs. V: crossing (r, c) at (r * (cols + 1) + c) * 2, x then y. NaN = not placed. */
export type WallLattice = { rows: number; cols: number; V: ArrayLike<number>; medianArea: number }

/**
 * An edge between two cells. down false: between (r, c) and (r, c + 1), a vertical line. down true: between (r, c) and
 * (r + 1, c), a horizontal line.
 */
export type EdgeRef = { r: number; c: number; down: boolean }

const MIN_CONTRAST = 20
const SAMPLES = 21
const SPAN_START = 0.15
const SPAN_END = 0.85
const HALF_WIDTH = 0.2
const WIDTH_QUANTILE = 25
const HIGH_QUANTILE = 75
const LOCAL_INK_WINDOW = 1.5
const LOCAL_INK_PERCENTILE = 2
const EDGE_BLOCK_CELLS = 0.3
const EDGE_TILT_MARGIN = 5

/**
 * The most rows or columns for which the line kernel keeps its share of the image side. Above it, 8 percent of the side is longer
 * than one cell, which erases a wall of one cell. A larger grid gets a fixed kernel of edgeLineCells cells instead.
 */
export const SHARE_KERNEL_MAX_CELLS = 12

/** The kernel of the line filter for the wall widths: a minimum for a small grid, a fixed length for a large grid. */
export function edgeLineKernel(
  rows: number,
  cols: number,
  cells: number,
  size: number,
): { minLength: number } | { length: number } {
  'worklet'
  return Math.max(rows, cols) > SHARE_KERNEL_MAX_CELLS ? { length: cells * size } : { minLength: cells * size }
}

/** All edges, row by row: the vertical edge to the right of the cell first, then the horizontal edge below it. */
export function listEdges(rows: number, cols: number): EdgeRef[] {
  'worklet'
  const edges: EdgeRef[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) edges.push({ r, c, down: false })
      if (r + 1 < rows) edges.push({ r, c, down: true })
    }
  }
  return edges
}

/** Crossing (i, j) as [x, y]. */
function crossing(V: ArrayLike<number>, cols: number, i: number, j: number): [number, number] {
  'worklet'
  const k = (i * (cols + 1) + j) * 2
  return [V[k] ?? NaN, V[k + 1] ?? NaN]
}

/** The two crossings at the ends of an edge. */
export function edgeEnds(V: ArrayLike<number>, cols: number, edge: EdgeRef): [[number, number], [number, number]] {
  'worklet'
  return edge.down
    ? [crossing(V, cols, edge.r + 1, edge.c), crossing(V, cols, edge.r + 1, edge.c + 1)]
    : [crossing(V, cols, edge.r, edge.c + 1), crossing(V, cols, edge.r + 1, edge.c + 1)]
}

/** Bilinear value of a 1-channel image at (x, y). The border repeats. */
function sample(image: Img, x: number, y: number): number {
  'worklet'
  const { data, width, height } = image
  const px = Math.min(Math.max(x, 0), width - 1)
  const py = Math.min(Math.max(y, 0), height - 1)
  const x0 = Math.floor(px)
  const y0 = Math.floor(py)
  const x1 = Math.min(x0 + 1, width - 1)
  const y1 = Math.min(y0 + 1, height - 1)
  const fx = px - x0
  const fy = py - y0
  const top = (data[y0 * width + x0] ?? 0) * (1 - fx) + (data[y0 * width + x1] ?? 0) * fx
  const bottom = (data[y1 * width + x0] ?? 0) * (1 - fx) + (data[y1 * width + x1] ?? 0) * fx
  return top * (1 - fy) + bottom * fy
}

/** The width of an edge: `low` decides thin or thick, `high` shows a line that is not the same along its length. */
export type Spread = { low: number; high: number }

/**
 * The dark width across the segment P to Q, in px: 21 profiles across it, each one the share of ink between the paper level and
 * `inkLevel`, and the 25th percentile of the profile sums. A dash or a gap in the line lowers a profile, so the low quantile
 * measures the line that is really there. `high` is the 75th percentile: it is above `low` where the line has dashes or gaps.
 * Both are NaN when no profile has enough contrast.
 */
export function edgeWidth(gray: Img, P: [number, number], Q: [number, number], size: number, inkLevel: number): Spread {
  'worklet'
  const dx = Q[0] - P[0]
  const dy = Q[1] - P[1]
  const length = Math.sqrt(dx * dx + dy * dy)
  if (!(length >= 1)) return { low: NaN, high: NaN }
  const nx = -dy / length
  const ny = dx / length
  const h = Math.trunc(HALF_WIDTH * size)
  const n = 2 * h + 1
  const widths: number[] = []
  const profile = new Float64Array(n)
  for (let i = 0; i < SAMPLES; i++) {
    const t = SPAN_START + ((SPAN_END - SPAN_START) * i) / (SAMPLES - 1)
    for (let j = 0; j < n; j++) {
      const offset = j - h
      profile[j] = sample(gray, P[0] + dx * t + offset * nx, P[1] + dy * t + offset * ny)
    }
    const background = percentile(profile, 85)
    if (!(background - inkLevel >= MIN_CONTRAST)) continue
    let sum = 0
    for (let j = 0; j < n; j++)
      sum += Math.min(Math.max((background - (profile[j] ?? 0)) / (background - inkLevel), 0), 1)
    widths.push(sum)
  }
  if (widths.length === 0) return { low: NaN, high: NaN }
  return { low: percentile(widths, WIDTH_QUANTILE), high: percentile(widths, HIGH_QUANTILE) }
}

/** The darkest ink near an edge (2nd percentile within 1.5 cells of its middle), never darker than `inkLevel`. */
export function localInkLevel(
  cv: Cv,
  gray: Img,
  P: [number, number],
  Q: [number, number],
  size: number,
  inkLevel: number,
): number {
  'worklet'
  const cx = (P[0] + Q[0]) / 2
  const cy = (P[1] + Q[1]) / 2
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return inkLevel
  const h = Math.trunc(LOCAL_INK_WINDOW * size)
  const y0 = Math.min(Math.max(Math.trunc(cy) - h, 0), gray.height)
  const y1 = Math.min(Math.max(Math.trunc(cy) + h, 0), gray.height)
  const x0 = Math.min(Math.max(Math.trunc(cx) - h, 0), gray.width)
  const x1 = Math.min(Math.max(Math.trunc(cx) + h, 0), gray.width)
  if (y1 <= y0 || x1 <= x0) return inkLevel
  const w = x1 - x0
  const window = new Uint8Array(w * (y1 - y0))
  for (let y = y0; y < y1; y++) window.set(gray.data.subarray(y * gray.width + x0, y * gray.width + x1), (y - y0) * w)
  const value = percentileNative(cv, { data: window, width: w, height: y1 - y0, channels: 1 }, LOCAL_INK_PERCENTILE)
  return Math.max(inkLevel, value)
}

/** The adaptive-threshold window for the wall line mask: 0.3 cell (odd), never below `inkBlock`. */
function edgeInkBlock(size: number, inkBlock: number): number {
  'worklet'
  return Math.max(inkBlock, Math.trunc(EDGE_BLOCK_CELLS * size) | 1)
}

/** The steepest lattice segment in degrees away from its own axis. */
export function maxTilt(V: ArrayLike<number>, rows: number, cols: number): number {
  'worklet'
  let best = 0
  const deg = 180 / Math.PI
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const [x, y] = crossing(V, cols, i, j)
      if (j < cols) {
        const [x2, y2] = crossing(V, cols, i, j + 1)
        const a = Math.atan2(Math.abs(y2 - y), Math.abs(x2 - x)) * deg
        if (Number.isFinite(a)) best = Math.max(best, a)
      }
      if (i < rows) {
        const [x2, y2] = crossing(V, cols, i + 1, j)
        const b = Math.atan2(Math.abs(x2 - x), Math.abs(y2 - y)) * deg
        if (Number.isFinite(b)) best = Math.max(best, b)
      }
    }
  }
  return best
}

/** The kernel tilts for the wall line mask: TILT_ANGLES, or wider (same step) when the lattice is steeper. */
function edgeTiltAngles(V: ArrayLike<number>, rows: number, cols: number): readonly number[] {
  'worklet'
  const need = Math.ceil(maxTilt(V, rows, cols) + EDGE_TILT_MARGIN)
  const widest = TILT_ANGLES[TILT_ANGLES.length - 1] ?? 0
  if (need <= widest) return TILT_ANGLES
  const angles: number[] = []
  for (let a = -need; a < need + 1; a += 3) angles.push(a)
  return angles
}

/**
 * The gray image the widths are measured on: ink that lies on a long straight stroke stays, the rest is paper white. A digit
 * stroke beside a wall then does not count as wall. inkLevel: the full-ink gray level of the photo (2nd percentile).
 */
function wallGray(cv: Cv, flat: Img, s: Settings, lattice: WallLattice): { gray: Img; inkLevel: number } {
  'worklet'
  const raw = cv.gray(flat)
  const inkLevel = percentileNative(cv, raw, 2)
  if (!s.edgeLineDilate) return { gray: raw, inkLevel }
  const size = Math.sqrt(lattice.medianArea)
  const ink = inkMask(cv, flat, { inkBlock: edgeInkBlock(size, s.inkBlock), inkC: s.inkC })
  const isolated = isolateLinesTilted(cv, ink, {
    ...edgeLineKernel(lattice.rows, lattice.cols, s.edgeLineCells, size),
    join: s.joinGap,
    angles: edgeTiltAngles(lattice.V, lattice.rows, lattice.cols),
  })
  const lines = cv.dilate(isolated, { width: s.edgeLineDilate, height: s.edgeLineDilate })
  return { gray: cv.or(raw, cv.not(lines)), inkLevel }
}

/** The widths of every edge of `listEdges(rows, cols)`, in the same order. NaN: not measurable (a crossing is missing, or no ink). */
export function measureEdges(
  cv: Cv,
  flat: Img,
  lattice: WallLattice,
  s: Settings,
): { low: Float64Array; high: Float64Array } {
  'worklet'
  const { gray, inkLevel } = wallGray(cv, flat, s, lattice)
  const size = Math.sqrt(lattice.medianArea)
  const edges = listEdges(lattice.rows, lattice.cols)
  const low = new Float64Array(edges.length)
  const high = new Float64Array(edges.length)
  for (let k = 0; k < edges.length; k++) {
    const [P, Q] = edgeEnds(lattice.V, lattice.cols, edges[k]!)
    const spread = edgeWidth(gray, P, Q, size, localInkLevel(cv, gray, P, Q, size, inkLevel))
    low[k] = spread.low
    high[k] = spread.high
  }
  return { low, high }
}

/** The threshold between two groups of values (the largest variance between the groups). Null for fewer than 2 values. */
export function otsu1d(values: ArrayLike<number>): number | null {
  'worklet'
  const v = Float64Array.from(values).sort()
  let total = 0
  for (const x of v) total += x
  let bestScore = -1
  let best: number | null = null
  let below = 0
  for (let i = 1; i < v.length; i++) {
    below += v[i - 1] ?? 0
    const d = below / i - (total - below) / (v.length - i)
    const score = i * (v.length - i) * d * d
    if (score > bestScore) {
      bestScore = score
      best = ((v[i - 1] ?? 0) + (v[i] ?? 0)) / 2
    }
  }
  return best
}
