/**
 * From edge widths to walls and regions: a thin/thick split, a repair of wall ends that stop in the middle of the grid, one
 * confidence for every edge, and the regions that the thin edges join.
 */
import { listEdges, otsu1d } from './edges'

/** [row, col] */
export type RegionCell = [number, number]

/** A wall that the repair flipped is never sure. */
const FLIPPED_CONFIDENCE = 0.25
/** A line that is thin in the most places and thick in others (a dashed wall) is never sure. */
const MIXED_CONFIDENCE = 0.2
/** The repair flips an edge only when that removes more dead ends than the flip costs, in units of the thin to thick gap. */
const REPAIR_COST_PER_DEAD_END = 1
const REPAIR_MAX_FLIPS = 20
/** An edge within this share of the thin to thick gap from the threshold is uncertain. */
export const UNCERTAIN_SHARE = 0.15

/** Edge index tables: where the vertical (right of the cell) and horizontal (below the cell) edge of a cell is in `listEdges`. */
function edgeTables(rows: number, cols: number): { right: Int32Array; down: Int32Array } {
  'worklet'
  const right = new Int32Array(rows * cols).fill(-1)
  const down = new Int32Array(rows * cols).fill(-1)
  let k = 0
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) right[r * cols + c] = k++
      if (r + 1 < rows) down[r * cols + c] = k++
    }
  }
  return { right, down }
}

/** The 4 edges that meet at the inner crossing (i, j). */
function crossingEdges(tables: { right: Int32Array; down: Int32Array }, cols: number, i: number, j: number): number[] {
  'worklet'
  const at = (r: number, c: number) => r * cols + c
  return [
    tables.right[at(i - 1, j - 1)] ?? -1,
    tables.right[at(i, j - 1)] ?? -1,
    tables.down[at(i - 1, j - 1)] ?? -1,
    tables.down[at(i - 1, j)] ?? -1,
  ]
}

/** The inner crossings where exactly one wall arrives. A wall of a region border never ends there. */
export function deadEnds(thick: ArrayLike<boolean>, rows: number, cols: number): [number, number][] {
  'worklet'
  const tables = edgeTables(rows, cols)
  const ends: [number, number][] = []
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      let n = 0
      for (const e of crossingEdges(tables, cols, i, j)) if (thick[e]) n++
      if (n === 1) ends.push([i, j])
    }
  }
  return ends
}

/**
 * Greedy repair: flips the dead-end edge closest to the threshold while a flip costs less than the dead ends it removes.
 * Widths that are NaN count as thick, with no cost to flip.
 */
export function repairDeadEnds(
  widths: ArrayLike<number>,
  threshold: number,
  gap: number,
  rows: number,
  cols: number,
): { thick: boolean[]; flipped: boolean[] } {
  'worklet'
  const tables = edgeTables(rows, cols)
  const thick: boolean[] = []
  const cost: number[] = []
  for (let k = 0; k < widths.length; k++) {
    const w = widths[k] ?? NaN
    cost.push(Number.isNaN(w) ? 0 : Math.abs(w - threshold) / gap)
    thick.push(Number.isNaN(w) || w >= threshold)
  }
  const flipped: boolean[] = thick.map(() => false)
  for (let n = 0; n < REPAIR_MAX_FLIPS; n++) {
    const ends = deadEnds(thick, rows, cols)
    if (ends.length === 0) break
    let best: [number, number] | null = null
    for (const [i, j] of ends) {
      for (const e of crossingEdges(tables, cols, i, j)) {
        thick[e] = !thick[e]
        const delta = (cost[e] ?? 0) - REPAIR_COST_PER_DEAD_END * (ends.length - deadEnds(thick, rows, cols).length)
        thick[e] = !thick[e]
        if (best === null || delta < best[0]) best = [delta, e]
      }
    }
    if (best === null || best[0] >= 0) break
    thick[best[1]] = !thick[best[1]]
    flipped[best[1]] = !flipped[best[1]]
  }
  return { thick, flipped }
}

/** The regions that the thin edges join (4-neighbours). Ordered by their first cell, cells row by row. */
export function regionsFromThick(thick: ArrayLike<boolean>, rows: number, cols: number): RegionCell[][] {
  'worklet'
  const parent = Array.from({ length: rows * cols }, (_, i) => i)
  const root = (x: number): number => {
    let y = x
    while (parent[y] !== y) {
      parent[y] = parent[parent[y] ?? y] ?? y
      y = parent[y] ?? y
    }
    return y
  }
  const edges = listEdges(rows, cols)
  edges.forEach((edge, k) => {
    if (thick[k]) return
    const a = edge.r * cols + edge.c
    const b = edge.down ? a + cols : a + 1
    parent[root(a)] = root(b)
  })
  const groups = new Map<number, RegionCell[]>()
  for (let i = 0; i < rows * cols; i++) {
    const key = root(i)
    const group = groups.get(key)
    const cell: RegionCell = [Math.floor(i / cols), i % cols]
    if (group) group.push(cell)
    else groups.set(key, [cell])
  }
  return [...groups.values()]
}

export type EdgeSplit = {
  threshold: number
  thin: number
  thickMean: number
  thick: boolean[]
  flipped: boolean[]
  /** 0..1 for every edge: 0 at the threshold, 1 at a full thin or thick width. A NaN width, a dashed line and a flipped edge are low. */
  confidence: number[]
}

function mean(list: number[]): number {
  'worklet'
  return list.reduce((sum, v) => sum + v, 0) / list.length
}

/** The thin/thick split of the widths, with the dead-end repair. Null when fewer than 2 edges are measurable. */
export function splitEdges(
  widths: ArrayLike<number>,
  rows: number,
  cols: number,
  upper: ArrayLike<number> = widths,
): EdgeSplit | null {
  'worklet'
  const values: number[] = []
  for (let k = 0; k < widths.length; k++) {
    const w = widths[k] ?? NaN
    if (!Number.isNaN(w)) values.push(w)
  }
  const threshold = values.length < 2 ? null : otsu1d(values)
  if (threshold === null) return null
  const low = values.filter((v) => v < threshold)
  const high = values.filter((v) => v >= threshold)
  if (low.length === 0 || high.length === 0) {
    // All widths are equal: there is no thin and thick to tell apart, so nothing is sure and nothing is repaired.
    const same = Array.from<number>({ length: widths.length })
    return {
      threshold,
      thin: NaN,
      thickMean: NaN,
      thick: same.map((_, k) => (widths[k] ?? NaN) >= threshold || Number.isNaN(widths[k] ?? NaN)),
      flipped: same.map(() => false),
      confidence: same.map(() => 0),
    }
  }
  const thin = mean(low)
  const thickMean = mean(high)
  const gap = thickMean - thin
  const { thick, flipped } = repairDeadEnds(widths, threshold, gap, rows, cols)
  const confidence = thick.map((_, k) => {
    const w = widths[k] ?? NaN
    if (Number.isNaN(w) || !(gap > 0)) return 0
    const sure = Math.min(1, Math.abs(w - threshold) / (0.5 * gap))
    // A dashed line has a low width of a thin line and a high width of a wall: it is not sure either way.
    const mixed = (upper[k] ?? w) >= threshold !== w >= threshold
    if (mixed) return Math.min(sure, MIXED_CONFIDENCE)
    return flipped[k] ? Math.min(sure, FLIPPED_CONFIDENCE) : sure
  })
  return { threshold, thin, thickMean, thick, flipped, confidence }
}
