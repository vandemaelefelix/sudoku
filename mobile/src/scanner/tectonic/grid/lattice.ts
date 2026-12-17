/**
 * Step 5: cells from connected white areas, repaired into a lattice of line crossings.
 * Port of the Python scanner's lattice step: find_cells_lattice + add_outer_lines (+ kink for the pipeline).
 * Vertex grids are flat Float64Arrays of (R+1) x (C+1) x 2 (x, y in flat px; NaN = not placed), like Python's V.
 * Python's ScanError is a thrown Error with the same message.
 */
import type { Cv, Img, Point } from '@/scanner/tectonic/cv/cv'
import {
  CC_AREA,
  CC_HEIGHT,
  CC_LEFT,
  CC_TOP,
  CC_WIDTH,
  arcLength,
  clipConvex,
  connectedComponents4,
  percentile,
  polygonArea,
  roundHalfEven,
} from '@/scanner/tectonic/cv/sample'
import { orderCorners } from './flatten'
import { inkMask, isolateLinesTilted } from './lines'
import type { Lattice, LatticeCell, LatticeInputs, LatticeStats, Sides } from '@/scanner/tectonic/types'
import type { Settings } from './settings'

export type { Lattice, LatticeCell, LatticeInputs, LatticeStats, Sides }

export const MIN_CELL_AREA = 0.4
export const MAX_CELL_AREA = 1.8
export const MIN_FILL = 0.6
export const MAX_ELONGATION = 2.0
export const SNAP_RADIUS = 0.3 // share of a cell: predicted vertices
export const SNAP_KNOWN_RADIUS = 0.2 // ... voted vertices
export const SNAP_MIN = 0.15 // min crossing response
export const OUTLIER_SHARE = 0.25
export const VOTE_SPREAD = 0.05
export const SNAP_PENALTY = 0.2
export const CORRECT_GROWTH = 1.25
export const CORRECT_SHARE = 0.1
export const LABEL_AMBIGUOUS = 0.3
export const OUTER_GAP = 0.8
export const OUTER_GAP_MAX = 2.5
export const OUTER_OUTSIDE = 0.1
export const OUTER_LINE_SHARE = 0.6
export const OUTER_MAX_ADD = 2

type LatticeSettings = Pick<Settings, 'inkBlock' | 'inkC' | 'joinGap' | 'cellClose'>

// ------------------------------------------------------------------------------------------------------------ numpy helpers

// Worklet helpers, not aliases: a worklet cannot call a host function captured from another runtime.
function f32(x: number): number {
  'worklet'
  return Math.fround(x)
}

/** np.median (mean of the two middle values). NaN for none. */
function median(values: number[]): number {
  'worklet'
  const n = values.length
  if (n === 0) return NaN
  const s = Float64Array.from(values).sort()
  return n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2
}

/** np.nanmedian. */
function nanMedian(values: number[]): number {
  'worklet'
  return median(values.filter((v) => !Number.isNaN(v)))
}

/** float32 np.mean(points, axis=0) of float32 points (sequential float32 sum, then a float32 division). */
function mean32(points: Point[]): Point {
  'worklet'
  let x = 0
  let y = 0
  for (const p of points) {
    x = f32(x + p.x)
    y = f32(y + p.y)
  }
  return { x: f32(x / points.length), y: f32(y / points.length) }
}

/** max over points of the float32 distance to their float32 mean. */
function spread32(points: Point[]): number {
  'worklet'
  const m = mean32(points)
  let worst = -Infinity
  for (const p of points) {
    const dx = f32(p.x - m.x)
    const dy = f32(p.y - m.y)
    worst = Math.max(worst, f32(Math.sqrt(f32(f32(dx * dx) + f32(dy * dy)))))
  }
  return worst
}

// --------------------------------------------------------------------------------------------------------------- vertices

function vx(V: Float64Array, w: number, r: number, c: number): number {
  'worklet'
  return V[(r * w + c) * 2]!
}
function vy(V: Float64Array, w: number, r: number, c: number): number {
  'worklet'
  return V[(r * w + c) * 2 + 1]!
}

/** fill_vertices: fill the NaN vertices of V (h x w) from known neighbours in the same row or column (in place order, like Python). */
export function fillVertices(V: Float64Array, h: number, w: number, stepR: Point, stepC: Point): Float64Array {
  'worklet'
  const F = V.slice()
  const known = (r: number, c: number) => r >= 0 && r < h && c >= 0 && c < w && !Number.isNaN(F[(r * w + c) * 2]!)
  const at = (r: number, c: number, k: number) => F[(r * w + c) * 2 + k]!
  for (let iter = 0; iter < h + w; iter++) {
    let changed = false
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (known(r, c)) continue
        const est: number[][] = []
        for (const [dr, dc] of [
          [0, 1],
          [1, 0],
        ] as const) {
          const before = known(r - dr, c - dc)
          const after = known(r + dr, c + dc)
          const step = dc ? stepC : stepR
          const e = [0, 0]
          for (let k = 0; k < 2; k++) {
            const st = k ? step.y : step.x
            if (before && after) e[k] = (at(r - dr, c - dc, k) + at(r + dr, c + dc, k)) / 2
            else if (before)
              e[k] = known(r - 2 * dr, c - 2 * dc)
                ? 2 * at(r - dr, c - dc, k) - at(r - 2 * dr, c - 2 * dc, k)
                : at(r - dr, c - dc, k) + st
            else if (after)
              e[k] = known(r + 2 * dr, c + 2 * dc)
                ? 2 * at(r + dr, c + dc, k) - at(r + 2 * dr, c + 2 * dc, k)
                : at(r + dr, c + dc, k) - st
          }
          if (before || after) est.push(e)
        }
        if (est.length) {
          for (let k = 0; k < 2; k++) {
            let s = 0
            for (const e of est) s += e[k]!
            F[(r * w + c) * 2 + k] = s / est.length
          }
          changed = true
        }
      }
    }
    if (!changed) break
  }
  return F
}

/** drop_outlier_vertices: NaN every vertex further than `limit` px from the midpoint of each pair of opposite neighbours. */
export function dropOutlierVertices(V: Float64Array, h: number, w: number, limit: number): Float64Array {
  'worklet'
  const G = V.slice()
  const placed = (r: number, c: number) => !Number.isNaN(V[(r * w + c) * 2]!)
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (!placed(r, c)) continue
      let best = Infinity
      let any = false
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ] as const) {
        const ar = r - dr
        const ac = c - dc
        const br = r + dr
        const bc = c + dc
        if (ar >= 0 && ac >= 0 && br < h && bc < w && placed(ar, ac) && placed(br, bc)) {
          const dx = vx(V, w, r, c) - (vx(V, w, ar, ac) + vx(V, w, br, bc)) / 2
          const dy = vy(V, w, r, c) - (vy(V, w, ar, ac) + vy(V, w, br, bc)) / 2
          best = Math.min(best, Math.sqrt(dx * dx + dy * dy))
          any = true
        }
      }
      if (any && best > limit) {
        G[(r * w + c) * 2] = NaN
        G[(r * w + c) * 2 + 1] = NaN
      }
    }
  }
  return G
}

/** kink: 95th percentile of the second difference of the crossings along every row and column line, in cells (NaN if none). */
export function kink(V: Float64Array, rows: number, cols: number): number {
  'worklet'
  const h = rows + 1
  const w = cols + 1
  const dist = (r0: number, c0: number, r1: number, c1: number) =>
    Math.sqrt((vx(V, w, r1, c1) - vx(V, w, r0, c0)) ** 2 + (vy(V, w, r1, c1) - vy(V, w, r0, c0)) ** 2)
  const across: number[] = []
  const down: number[] = []
  for (let r = 0; r < h; r++) for (let c = 0; c + 1 < w; c++) across.push(dist(r, c, r, c + 1))
  for (let r = 0; r + 1 < h; r++) for (let c = 0; c < w; c++) down.push(dist(r, c, r + 1, c))
  const size = Math.sqrt(nanMedian(across) * nanMedian(down))
  const second = (r0: number, c0: number, r1: number, c1: number, r2: number, c2: number) => {
    const dx = vx(V, w, r0, c0) - 2 * vx(V, w, r1, c1) + vx(V, w, r2, c2)
    const dy = vy(V, w, r0, c0) - 2 * vy(V, w, r1, c1) + vy(V, w, r2, c2)
    return Math.sqrt(dx * dx + dy * dy)
  }
  const d: number[] = []
  if (w > 2) for (let r = 0; r < h; r++) for (let c = 0; c + 2 < w; c++) d.push(second(r, c, r, c + 1, r, c + 2) / size)
  if (h > 2) for (let r = 0; r + 2 < h; r++) for (let c = 0; c < w; c++) d.push(second(r, c, r + 1, c, r + 2, c) / size)
  const finite = d.filter((v) => Number.isFinite(v))
  return finite.length ? percentile(finite, 95) : NaN
}

/** crossing_response: sqrt(horizontal ink density * vertical ink density), float32, one value per pixel. */
export function crossingResponse(cv: Cv, ink: Img, size: number): Float32Array {
  'worklet'
  // all native: float32 like numpy, so the products and roots are the same bits
  const unit = cv.toFloat(ink, 1 / 255)
  const length = Math.max(Math.trunc(0.25 * size) | 1, 3)
  return cv.sqrt(cv.multiply(cv.boxBlur(unit, length, 1), cv.boxBlur(unit, 1, length))).data
}

type Response = { data: Float32Array; width: number; height: number }

/** snap_vertices: move each vertex to the strongest crossing within `radius` px (predicted) or `knownRadius` (voted, 0 = leave);
 * `frozen` vertices stay. Returns the new grid and the move distances. */
export function snapVertices(
  F: Float64Array,
  h: number,
  w: number,
  known: Uint8Array,
  response: () => Response,
  radius: number,
  knownRadius = 0,
  frozen: Uint8Array | null = null,
): { V: Float64Array; moves: number[] } {
  'worklet'
  const G = F.slice()
  const moves: number[] = []
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const i = r * w + c
      const rad = known[i] ? knownRadius : radius
      if (rad <= 0 || Number.isNaN(F[i * 2]!) || (frozen !== null && frozen[i])) continue
      const x = F[i * 2]!
      const y = F[i * 2 + 1]!
      const resp = response()
      const x0 = Math.max(Math.trunc(x - rad), 0)
      const x1 = Math.min(Math.trunc(x + rad) + 1, resp.width)
      const y0 = Math.max(Math.trunc(y - rad), 0)
      const y1 = Math.min(Math.trunc(y + rad) + 1, resp.height)
      if (x1 <= x0 || y1 <= y0) continue
      let best = -Infinity
      let bx = x0
      let by = y0
      let bValue = 0
      let bDist = 0
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const dist = Math.hypot(xx - x, yy - y)
          const value = dist <= rad ? resp.data[yy * resp.width + xx]! : 0
          const score = value * (1 - (SNAP_PENALTY * dist) / rad)
          if (score > best) {
            best = score
            bx = xx
            by = yy
            bValue = value
            bDist = dist
          }
        }
      }
      if (bValue >= SNAP_MIN) {
        G[i * 2] = bx
        G[i * 2 + 1] = by
        moves.push(bDist)
      }
    }
  }
  return { V: G, moves }
}

// ----------------------------------------------------------------------------------------------------------------- labels

/** label_steps: (column step, row step) in px for cell centres, or null. */
export function labelSteps(P: Point[]): Point | null {
  'worklet'
  const n = P.length
  const a: number[] = []
  const b: number[] = []
  for (let i = 0; i < n; i++) {
    let across = Infinity
    let down = Infinity
    for (let j = 0; j < n; j++) {
      if (i === j) continue
      const adx = Math.abs(P[j]!.x - P[i]!.x)
      const ady = Math.abs(P[j]!.y - P[i]!.y)
      if (adx > 2 * ady) across = Math.min(across, adx)
      if (ady > 2 * adx) down = Math.min(down, ady)
    }
    if (Number.isFinite(across)) a.push(across)
    if (Number.isFinite(down)) b.push(down)
  }
  if (!a.length || !b.length) return null
  return { x: median(a), y: median(b) }
}

/** grid_labels2: row and column labels of cell centres, grown from the middle cell by offsets in steps (see lattice.py). */
export function gridLabels2(P: Point[]): { rows: number[]; cols: number[] } {
  'worklet'
  const n = P.length
  const step = labelSteps(P)
  if (step === null) return { rows: Array.from({ length: n }, () => 0), cols: Array.from({ length: n }, () => 0) }
  const Q = P.map((p) => ({ x: p.x / step.x, y: p.y / step.y }))
  const D = new Float64Array(n * n)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const dx = Q[j]!.x - Q[i]!.x
      const dy = Q[j]!.y - Q[i]!.y
      D[i * n + j] = i === j ? Infinity : Math.sqrt(dx * dx + dy * dy)
    }
  const rx = new Float64Array(n) // column label
  const ry = new Float64Array(n) // row label
  const done = new Uint8Array(n)
  const mx = median(P.map((p) => p.x))
  const my = median(P.map((p) => p.y))
  let start = 0
  let startD = Infinity
  P.forEach((p, i) => {
    const d = Math.sqrt((p.x - mx) ** 2 + (p.y - my) ** 2)
    if (d < startD) {
      startD = d
      start = i
    }
  })
  done[start] = 1
  let left = n - 1
  while (left > 0) {
    let bi = -1
    let bj = -1
    let bd = Infinity
    for (let i = 0; i < n; i++) {
      if (!done[i]) continue
      for (let j = 0; j < n; j++) {
        if (done[j]) continue
        const d = D[i * n + j]!
        if (d < bd || (bi < 0 && d === bd)) {
          // row-major first minimum, like np.argmin (an all-inf sub keeps bi = -1 only if nothing is finite)
          bd = d
          bi = i
          bj = j
        }
      }
    }
    if (bi < 0 || !Number.isFinite(bd)) break
    const dx = Q[bj]!.x - Q[bi]!.x
    const dy = Q[bj]!.y - Q[bi]!.y
    const rdx = roundHalfEven(dx)
    const rdy = roundHalfEven(dy)
    if (Math.max(Math.abs(dx - rdx), Math.abs(dy - rdy)) > LABEL_AMBIGUOUS) {
      D[bi * n + bj] = Infinity
      continue
    }
    rx[bj] = rx[bi]! + rdx
    ry[bj] = ry[bi]! + rdy
    done[bj] = 1
    left--
  }
  if (left > 0) {
    // only ambiguous offsets left: the label nearest to its position inside the grid found so far
    const L: number[] = []
    for (let i = 0; i < n; i++) if (done[i]) L.push(i)
    let lox = Infinity
    let loy = Infinity
    let hix = -Infinity
    let hiy = -Infinity
    for (const i of L) {
      lox = Math.min(lox, rx[i]!)
      hix = Math.max(hix, rx[i]!)
      loy = Math.min(loy, ry[i]!)
      hiy = Math.max(hiy, ry[i]!)
    }
    for (let j = 0; j < n; j++) {
      if (done[j]) continue
      let near = L[0]!
      let nd = Infinity
      for (const i of L) {
        const d = Math.sqrt((Q[i]!.x - Q[j]!.x) ** 2 + (Q[i]!.y - Q[j]!.y) ** 2)
        if (d < nd) {
          nd = d
          near = i
        }
      }
      rx[j] = Math.min(Math.max(rx[near]! + roundHalfEven(Q[j]!.x - Q[near]!.x), lox), hix)
      ry[j] = Math.min(Math.max(ry[near]! + roundHalfEven(Q[j]!.y - Q[near]!.y), loy), hiy)
    }
  }
  let minX = Infinity
  let minY = Infinity
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, rx[i]!)
    minY = Math.min(minY, ry[i]!)
  }
  return { rows: Array.from(ry, (v) => v - minY), cols: Array.from(rx, (v) => v - minX) }
}

// ------------------------------------------------------------------------------------------------------------------ cells

/** contour_of + four_corners: the outer contour of label `id` inside its bbox, its convex hull, and that hull as 4 corners or null. */
function cornersOf(
  cv: Cv,
  runs: Int32Array,
  list: number[],
  x: number,
  y: number,
  w: number,
  h: number,
): Point[] | null {
  'worklet'
  // the component drawn from its runs (`list`: run indices), not by testing every label in its box
  const sub: Img = { data: new Uint8Array(w * h), width: w, height: h, channels: 1 }
  for (const q of list) {
    const o = (runs[q * 4]! - y) * w - x
    sub.data.fill(255, o + runs[q * 4 + 1]!, o + runs[q * 4 + 2]!)
  }
  let best: Point[] = []
  let bestArea = -Infinity
  for (const c of cv.findContours(sub, 'external')) {
    const a = polygonArea(c)
    if (a > bestArea) {
      bestArea = a
      best = c
    }
  }
  const hull = cv.convexHull(best.map((p) => ({ x: p.x + x, y: p.y + y })))
  const corners = cv.approxPolyDP(hull, 0.04 * arcLength(hull, true), true)
  return corners.length === 4 ? corners : null
}

/** lattice_quad: the 4 crossings around cell (r, c), moved inward by `inset` px; null if one is not placed. */
function latticeQuad(F: Float64Array, w: number, r: number, c: number, inset: number): Point[] | null {
  'worklet'
  const q = [
    [r, c],
    [r, c + 1],
    [r + 1, c + 1],
    [r + 1, c],
  ].map(([rr, cc]) => ({ x: vx(F, w, rr!, cc!), y: vy(F, w, rr!, cc!) }))
  if (q.some((p) => Number.isNaN(p.x) || Number.isNaN(p.y))) return null
  const mx = (q[0]!.x + q[1]!.x + q[2]!.x + q[3]!.x) / 4
  const my = (q[0]!.y + q[1]!.y + q[2]!.y + q[3]!.y) / 4
  return q.map((p) => {
    const ix = mx - p.x
    const iy = my - p.y
    const len = Math.max(Math.sqrt(ix * ix + iy * iy), 1e-6)
    return { x: p.x + (ix / len) * inset, y: p.y + (iy / len) * inset }
  })
}

function roundPoints(q: Point[]): Point[] {
  'worklet'
  return q.map((p) => ({ x: roundHalfEven(p.x), y: roundHalfEven(p.y) }))
}
function toF32(q: Point[]): Point[] {
  'worklet'
  return q.map((p) => ({ x: f32(p.x), y: f32(p.y) }))
}

function repairedCell(r: number, c: number, quad: Point[]): LatticeCell {
  'worklet'
  return {
    r,
    c,
    repaired: true,
    corrected: false,
    quad: roundPoints(quad),
    centre: {
      x: (quad[0]!.x + quad[1]!.x + quad[2]!.x + quad[3]!.x) / 4,
      y: (quad[0]!.y + quad[1]!.y + quad[2]!.y + quad[3]!.y) / 4,
    },
    area: polygonArea(toF32(quad)),
  }
}

type Shared = { ink: () => Img; lines: () => Img; response: (size: number) => Response }

function shared(cv: Cv, flat: Img, s: LatticeSettings, pre: LatticeInputs): Shared {
  'worklet'
  let ink = pre.ink ?? null
  let lines = pre.lines ?? null
  let response: Response | null = null
  const getInk = () => (ink ??= inkMask(cv, flat, s))
  return {
    ink: getInk,
    lines: () => (lines ??= isolateLinesTilted(cv, getInk(), { join: s.joinGap })),
    response: (size) =>
      (response ??= { data: crossingResponse(cv, getInk(), size), width: flat.width, height: flat.height }),
  }
}

type Found = { V: Float64Array; rows: number; cols: number; cells: LatticeCell[]; stats: LatticeStats }

/** find_cells_lattice: cells found directly as areas between lines, plus missing cells built from a lattice of shared corners. */
function findCellsLatticeWith(cv: Cv, flat: Img, s: LatticeSettings, sh: Shared, snap: boolean): Found {
  'worklet'
  const W = flat.width
  const H = flat.height
  const free = cv.not(cv.morphClose(sh.lines(), { width: s.cellClose, height: s.cellClose }))
  const { count, stats, centroids, runs } = connectedComponents4(free)
  const st = (i: number, k: number) => stats[i * 5 + k]!
  const ids: number[] = []
  for (let i = 1; i < count; i++) if (st(i, CC_AREA) > 0.0005 * W * H) ids.push(i)
  if (!ids.length) throw new Error('no areas between lines')
  const rough = median(ids.map((i) => st(i, CC_AREA)))
  const normal = ids.map((i) => st(i, CC_AREA)).filter((a) => MIN_CELL_AREA * rough <= a && a <= MAX_CELL_AREA * rough)
  if (!normal.length) throw new Error('no areas of cell size')
  const medianArea = median(normal)
  const found: number[] = []
  for (const i of ids) {
    const area = st(i, CC_AREA)
    if (!(MIN_CELL_AREA * medianArea <= area && area <= MAX_CELL_AREA * medianArea)) continue
    const w = st(i, CC_WIDTH)
    const h = st(i, CC_HEIGHT)
    if (area / (w * h) >= MIN_FILL && Math.max(w, h) / Math.min(w, h) <= MAX_ELONGATION) found.push(i)
  }
  if (!found.length) throw new Error('no cell-shaped areas')

  const size = Math.sqrt(medianArea)
  const { rows: rowOf, cols: colOf } = gridLabels2(
    found.map((i) => ({ x: centroids[i * 2]!, y: centroids[i * 2 + 1]! })),
  )
  const R = Math.max(...rowOf) + 1
  const C = Math.max(...colOf) + 1
  const w = C + 1
  const h = R + 1
  const runsOf = new Map<number, number[]>() // found label -> its run indices
  for (const i of found) runsOf.set(i, [])
  for (let q = 0; q < runs!.length / 4; q++) runsOf.get(runs![q * 4 + 3]!)?.push(q)
  const at = new Map<number, LatticeCell>() // r * C + c, insertion order = Python's dict order
  let conflicts = 0
  found.forEach((i, k) => {
    const r = rowOf[k]!
    const c = colOf[k]!
    if (at.has(r * C + c)) {
      conflicts++
      return
    }
    const quad = cornersOf(cv, runs!, runsOf.get(i)!, st(i, CC_LEFT), st(i, CC_TOP), st(i, CC_WIDTH), st(i, CC_HEIGHT))
    at.set(r * C + c, {
      r,
      c,
      repaired: false,
      corrected: false,
      quad,
      centre: { x: centroids[i * 2]!, y: centroids[i * 2 + 1]! },
      area: st(i, CC_AREA),
    })
  })
  const votes = new Map<number, Point[]>() // vertex r * w + c -> corners (float32) of the found cells that touch it
  for (const cell of at.values()) {
    if (cell.quad === null) continue
    const [tl, tr, br, bl] = orderCorners(cell.quad) as [Point, Point, Point, Point]
    const { r, c } = cell
    for (const [v, p] of [
      [r * w + c, tl],
      [r * w + c + 1, tr],
      [(r + 1) * w + c + 1, br],
      [(r + 1) * w + c, bl],
    ] as const) {
      const list = votes.get(v)
      if (list) list.push(p)
      else votes.set(v, [p])
    }
  }
  let V: Float64Array = new Float64Array(h * w * 2).fill(NaN)
  for (const [v, points] of votes) {
    if (spread32(points) > OUTLIER_SHARE * size) continue // corners too far apart for one crossing: fill from neighbours
    const m = mean32(points)
    V[v * 2] = m.x
    V[v * 2 + 1] = m.y
  }
  let anyPlaced = false
  for (let v = 0; v < h * w; v++) if (!Number.isNaN(V[v * 2]!)) anyPlaced = true
  if (!anyPlaced) throw new Error('no cell has 4 clean corners')
  V = dropOutlierVertices(V, h, w, OUTLIER_SHARE * size)
  const inner: number[] = []
  for (const [v, points] of votes) {
    if (points.length !== 4 || Number.isNaN(V[v * 2]!)) continue
    for (const p of points) inner.push(Math.sqrt((p.x - V[v * 2]!) ** 2 + (p.y - V[v * 2 + 1]!) ** 2))
  }
  const inset = inner.length ? median(inner) : 0
  const sx: number[][] = [[], []]
  const sy: number[][] = [[], []]
  for (let r = 0; r < h; r++)
    for (let c = 0; c + 1 < w; c++)
      for (let k = 0; k < 2; k++) sx[k]!.push(V[(r * w + c + 1) * 2 + k]! - V[(r * w + c) * 2 + k]!)
  for (let r = 0; r + 1 < h; r++)
    for (let c = 0; c < w; c++)
      for (let k = 0; k < 2; k++) sy[k]!.push(V[((r + 1) * w + c) * 2 + k]! - V[(r * w + c) * 2 + k]!)
  const stepC = { x: nanMedian(sx[0]!), y: nanMedian(sx[1]!) }
  const stepR = { x: nanMedian(sy[0]!), y: nanMedian(sy[1]!) }
  let F = fillVertices(V, h, w, stepR, stepC)
  let moves: number[] = []
  if (snap) {
    // a voted vertex is trusted when its cells agree; only where they disagree (a digit cut one of them short) is it snapped
    const agree = new Uint8Array(h * w)
    for (const [v, points] of votes) agree[v] = spread32(points) <= VOTE_SPREAD * size ? 1 : 0
    const known = new Uint8Array(h * w)
    for (let v = 0; v < h * w; v++) known[v] = Number.isNaN(V[v * 2]!) ? 0 : 1
    ;({ V: F, moves } = snapVertices(
      F,
      h,
      w,
      known,
      () => sh.response(size),
      SNAP_RADIUS * size,
      SNAP_KNOWN_RADIUS * size,
      agree,
    ))
  }
  let failed = 0
  let corrected = 0
  for (const cell of at.values()) {
    // a digit stroke touching a line can cut a found area short: redraw it from the lattice (two corners off, see lattice.py)
    const lq = latticeQuad(F, w, cell.r, cell.c, inset)
    if (lq === null || cell.quad === null) continue
    const foundQ = orderCorners(cell.quad)
    let off = 0
    foundQ.forEach((p, k) => {
      if (Math.sqrt((p.x - lq[k]!.x) ** 2 + (p.y - lq[k]!.y) ** 2) > CORRECT_SHARE * size) off++
    })
    if (off < 2) continue
    const lq32 = toF32(lq)
    const area = polygonArea(lq32)
    const foundArea = polygonArea(foundQ)
    if (
      !(
        area / foundArea >= 1.0 &&
        area / foundArea <= CORRECT_GROWTH &&
        clipConvex(foundQ, lq32).area >= 0.9 * foundArea
      )
    )
      continue
    cell.quad = roundPoints(lq)
    cell.corrected = true
    corrected++
  }
  const cells = [...at.values()]
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      if (at.has(r * C + c)) continue
      const quad = latticeQuad(F, w, r, c, inset)
      if (quad === null) failed++
      else cells.push(repairedCell(r, c, quad))
    }
  }
  // leftover blobs: bigger than a cell and not the paper margin around the grid (touches the image border)
  let bigBlobs = 0
  for (const i of ids) {
    if (st(i, CC_AREA) <= MAX_CELL_AREA * medianArea) continue
    const border =
      st(i, CC_LEFT) === 0 ||
      st(i, CC_TOP) === 0 ||
      st(i, CC_LEFT) + st(i, CC_WIDTH) >= W ||
      st(i, CC_TOP) + st(i, CC_HEIGHT) >= H
    if (!border) bigBlobs++
  }
  return {
    V: F,
    rows: R,
    cols: C,
    cells,
    stats: {
      direct: cells.filter((c) => !c.repaired).length,
      failed,
      conflicts,
      bigBlobs,
      medianArea,
      inset,
      corrected,
      moves,
      added: { left: 0, right: 0, top: 0, bottom: 0 },
    },
  }
}

// ------------------------------------------------------------------------------------------------------------ outer lines

function outerGap(V: Float64Array, h: number, w: number, W: number, H: number, side: keyof Sides): number {
  'worklet'
  let v = side === 'left' || side === 'top' ? Infinity : -Infinity
  if (side === 'left') for (let r = 0; r < h; r++) v = Math.min(v, vx(V, w, r, 0))
  if (side === 'right') for (let r = 0; r < h; r++) v = Math.max(v, vx(V, w, r, w - 1))
  if (side === 'top') for (let c = 0; c < w; c++) v = Math.min(v, vy(V, w, 0, c))
  if (side === 'bottom') for (let c = 0; c < w; c++) v = Math.max(v, vy(V, w, h - 1, c))
  return side === 'right' ? W - v : side === 'bottom' ? H - v : v
}

/** line_share: share of points sampled along the polyline (20 per segment) that lie on `mask`. */
export function lineShare(mask: Img, pts: Point[], nPer = 20): number {
  'worklet'
  let on = 0
  let total = 0
  const step = 1 / nPer
  for (let s = 0; s + 1 < pts.length; s++) {
    const a = pts[s]!
    const b = pts[s + 1]!
    for (let k = 0; k < nPer; k++) {
      const t = k * step
      const x = Math.min(Math.max(roundHalfEven(a.x + (b.x - a.x) * t), 0), mask.width - 1)
      const y = Math.min(Math.max(roundHalfEven(a.y + (b.y - a.y) * t), 0), mask.height - 1)
      if (mask.data[y * mask.width + x]! > 0) on++
      total++
    }
  }
  return on / total
}

/** _extend: V with one line added on `side`, extrapolated from the two before it. Returns the grid, its size and the new indices. */
function extend(
  V: Float64Array,
  h: number,
  w: number,
  side: keyof Sides,
): { E: Float64Array; h: number; w: number; idx: number[] } {
  'worklet'
  const horizontal = side === 'left' || side === 'right'
  const nh = horizontal ? h : h + 1
  const nw = horizontal ? w + 1 : w
  const E = new Float64Array(nh * nw * 2)
  const dr = side === 'top' ? 1 : 0
  const dc = side === 'left' ? 1 : 0
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++)
      for (let k = 0; k < 2; k++) E[((r + dr) * nw + c + dc) * 2 + k] = V[(r * w + c) * 2 + k]!
  const idx: number[] = []
  const n = horizontal ? h : w
  for (let j = 0; j < n; j++) {
    // the new vertex, its neighbour and the one after that, as indices into V
    const [at, a, b]: [number, number, number] =
      side === 'right'
        ? [j * nw + w, j * w + w - 1, j * w + w - 2]
        : side === 'left'
          ? [j * nw, j * w, j * w + 1]
          : side === 'bottom'
            ? [h * nw + j, (h - 1) * w + j, (h - 2) * w + j]
            : [j, j, w + j]
    for (let k = 0; k < 2; k++) E[at * 2 + k] = 2 * V[a * 2 + k]! - V[b * 2 + k]!
    idx.push(at)
  }
  return { E, h: nh, w: nw, idx }
}

/** add_outer_lines: add a missing outer row or column (04) where the lattice ends OUTER_GAP..OUTER_GAP_MAX cells before the
 * image edge and the extrapolated line, snapped, lies inside the image and on line ink. */
function addOuterLinesWith(cv: Cv, flat: Img, sh: Shared, found: Found): Found {
  'worklet'
  let V = found.V
  let h = found.rows + 1
  let w = found.cols + 1
  if (V.some((v) => Number.isNaN(v)) || h < 3 || w < 3) return found
  const W = flat.width
  const H = flat.height
  const size = Math.sqrt(found.stats.medianArea)
  let mask: Img | null = null
  const added: Sides = { left: 0, right: 0, top: 0, bottom: 0 }
  for (const side of ['left', 'right', 'top', 'bottom'] as const) {
    if (outerGap(V, h, w, W, H, side) > OUTER_GAP_MAX * size) continue
    while (added[side] < OUTER_MAX_ADD && outerGap(V, h, w, W, H, side) > OUTER_GAP * size) {
      if (mask === null) {
        const d = Math.max(Math.trunc(0.1 * size) | 1, 3)
        mask = cv.dilate(sh.lines(), { width: d, height: d })
      }
      const ext = extend(V, h, w, side)
      const known = new Uint8Array(ext.h * ext.w).fill(1)
      for (const i of ext.idx) known[i] = 0
      const E = snapVertices(ext.E, ext.h, ext.w, known, () => sh.response(size), SNAP_RADIUS * size).V
      const pts = ext.idx.map((i) => ({ x: E[i * 2]!, y: E[i * 2 + 1]! }))
      const margin = OUTER_OUTSIDE * size
      const inside = pts.every((p) => p.x >= -margin && p.y >= -margin && p.x <= W + margin && p.y <= H + margin)
      if (!(inside && lineShare(mask, pts) >= OUTER_LINE_SHARE)) break
      V = E
      h = ext.h
      w = ext.w
      added[side]++
    }
  }
  if (!added.left && !added.right && !added.top && !added.bottom) return found
  const R = h - 1
  const C = w - 1
  const cells = found.cells.map((c) => ({ ...c, r: c.r + added.top, c: c.c + added.left }))
  const have = new Set(cells.map((c) => c.r * C + c.c))
  for (let r = 0; r < R; r++)
    for (let c = 0; c < C; c++)
      if (!have.has(r * C + c)) cells.push(repairedCell(r, c, latticeQuad(V, w, r, c, found.stats.inset)!))
  return { V, rows: R, cols: C, cells, stats: { ...found.stats, added } }
}

// ------------------------------------------------------------------------------------------------------------------- entry

/**
 * The lattice of a trimmed flat RGB(A) image: find_cells_lattice (with snapping) + add_outer_lines, as pipeline.find_cells calls
 * them. `inputs` may pass the ink mask and isolateLinesTilted(ink, join) when the caller has them. Throws Error(ScanError text).
 */
export function findLattice(cv: Cv, flat: Img, s: LatticeSettings, inputs: LatticeInputs = {}, snap = true): Lattice {
  'worklet'
  const sh = shared(cv, flat, s, inputs)
  const res = addOuterLinesWith(cv, flat, sh, findCellsLatticeWith(cv, flat, s, sh, snap))
  // stats.direct counts found cells (outer lines only add repaired ones)
  const cells = res.cells.slice().sort((a, b) => a.r - b.r || a.c - b.c)
  return { rows: res.rows, cols: res.cols, V: res.V, cells, stats: res.stats }
}
