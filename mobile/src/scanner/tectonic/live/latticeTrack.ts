/**
 * Temporal stability for the live lattice estimate. Pure, worklet-safe; keep the state between frames like
 * chooseGrid's (e.g. a Synchronizable on the camera thread). The state holds plain arrays (no typed arrays) for that reason.
 *
 * - rows x cols change only after SWITCH_FRAMES consecutive frames agree on the new size (hysteresis).
 * - Crossings are kept in the quad's unit square and smoothed there, so the dots follow the live quad with no lag and only the
 *   estimate's own jitter is smoothed. A frame without an estimate keeps the last lattice (projected through the current quad)
 *   for HOLD_FRAMES frames, then the dots fall back to the outline.
 */
import type { LatticeEstimate } from './estimateLattice'
import { invert, project, unitToQuad } from '@/scanner/tectonic/cv/homography'
import type { Quad } from '@/scanner/tectonic/cv/cv'

export const SWITCH_FRAMES = 3
export const HOLD_FRAMES = 10
/** Weight of the new estimate in the running average of the unit crossings. */
export const SMOOTHING = 0.35

/** unit: shown crossings in the quad's unit square, [u, v] pairs row-major, or null. cand*: a new size waiting for its frames. */
export type LatticeTrack = {
  rows: number
  cols: number
  unit: number[] | null
  candRows: number
  candCols: number
  candCount: number
  misses: number
}

export const NO_LATTICE: LatticeTrack = {
  rows: 0,
  cols: 0,
  unit: null,
  candRows: 0,
  candCols: 0,
  candCount: 0,
  misses: 0,
}

/** crossings: normalised frame coords like the quad; unit: the same in the quad's unit square (0..1 inside the quad). */
export type ShownLattice = { rows: number; cols: number; crossings: Float32Array; unit: Float32Array }

function toUnit(estimate: LatticeEstimate, quad: Quad): number[] | null {
  'worklet'
  const h = unitToQuad(quad)
  const back = h === null ? null : invert(h)
  if (back === null) return null
  const out: number[] = []
  for (let i = 0; i < estimate.crossings.length; i += 2) {
    const p = project(back, estimate.crossings[i]!, estimate.crossings[i + 1]!)
    out.push(p.x, p.y)
  }
  return out
}

/** The tracked lattice projected through quad, or null: for frames that skip the estimate (the track does not change). */
export function showLattice(track: LatticeTrack, quad: Quad): ShownLattice | null {
  'worklet'
  const unit = track.unit
  const h = unitToQuad(quad)
  if (unit === null || h === null) return null
  const crossings = new Float32Array(unit.length)
  for (let i = 0; i < unit.length; i += 2) {
    const p = project(h, unit[i]!, unit[i + 1]!)
    crossings[i] = p.x
    crossings[i + 1] = p.y
  }
  return { rows: track.rows, cols: track.cols, crossings, unit: Float32Array.from(unit) }
}

/**
 * One frame. quad: the tracked grid this frame (null when none: the track resets; also pass null on `switched`). estimate:
 * estimateLattice for this frame and quad, or null. Returns the next state and what to draw (null: dots on the outline).
 */
export function trackLattice(
  track: LatticeTrack,
  estimate: LatticeEstimate | null,
  quad: Quad | null,
): { track: LatticeTrack; shown: ShownLattice | null } {
  'worklet'
  if (quad === null) return { track: NO_LATTICE, shown: null }
  const unit = estimate === null ? null : toUnit(estimate, quad)
  let next: LatticeTrack
  if (estimate === null || unit === null) {
    next = { ...track, candCount: 0, misses: track.misses + 1 }
  } else if (track.unit !== null && estimate.rows === track.rows && estimate.cols === track.cols) {
    const smoothed = track.unit.slice()
    for (let i = 0; i < smoothed.length; i++) smoothed[i] = smoothed[i]! + SMOOTHING * (unit[i]! - smoothed[i]!)
    next = { ...track, unit: smoothed, candCount: 0, misses: 0 }
  } else {
    const same = estimate.rows === track.candRows && estimate.cols === track.candCols
    const count = same ? track.candCount + 1 : 1
    next =
      count >= SWITCH_FRAMES
        ? { rows: estimate.rows, cols: estimate.cols, unit, candRows: 0, candCols: 0, candCount: 0, misses: 0 }
        : { ...track, candRows: estimate.rows, candCols: estimate.cols, candCount: count, misses: track.misses + 1 }
  }
  if (next.unit !== null && next.misses > HOLD_FRAMES) next = { ...next, rows: 0, cols: 0, unit: null }
  return { track: next, shown: showLattice(next, quad) }
}
