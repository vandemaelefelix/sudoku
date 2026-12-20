/**
 * Shared types of the Tectonic grid step: what flows between the stages. The stages are plain functions (worklets, `cv` first).
 */
import type { Img, Mat3, Point } from './cv/cv'

// ------------------------------------------------------------------------------------------------------------- outline

/** A ranked outline candidate in full-resolution pixels. `contour`: the traced outline the quad was simplified from (for flattenPadded). */
export type Candidate = { quad: Point[]; share: number; contour: Point[] }

export type Shrunk = { small: Img; scale: number }
/** `image` scaled to `longSide`; the pipeline passes a cached one so each (photo, size) is shrunk once. */
export type Shrink = (image: Img, longSide: number) => Shrunk

// ------------------------------------------------------------------------------------------------------- flatten, trim

/** A warped image and the 3x3 matrix that maps photo pixels to it. */
export type Flat = { image: Img; matrix: Mat3 }

/** The trim cut: rows [top, bottom) x columns [left, right) of the padded flat image. */
export type TrimBox = { top: number; left: number; bottom: number; right: number }

// ------------------------------------------------------------------------------------------------------------- lattice

export type LatticeCell = {
  r: number
  c: number
  /** Built from the lattice (no area was found there). */
  repaired: boolean
  /** A found cell redrawn from the lattice (a digit stroke cut it short). */
  corrected: boolean
  /** 4 integer corners (found: approxPolyDP order; repaired/corrected: tl, tr, br, bl), null if the found area had no 4 clean corners. */
  quad: Point[] | null
  centre: Point
  area: number
}

export type Sides = { left: number; right: number; top: number; bottom: number }

export type LatticeStats = {
  direct: number
  failed: number
  conflicts: number
  bigBlobs: number
  medianArea: number
  inset: number
  corrected: number
  moves: number[]
  added: Sides
}

export type Lattice = {
  rows: number
  cols: number
  /** (rows+1) * (cols+1) * 2: crossing (r, c) is at V[(r * (cols+1) + c) * 2 + {0: x, 1: y}]. NaN = not placed. */
  V: Float64Array
  /** Sorted by (r, c). */
  cells: LatticeCell[]
  stats: LatticeStats
}

/** Images the caller may already have (ink mask, and isolateLinesTilted of it with the join gap). */
export type LatticeInputs = { ink?: Img; lines?: Img }
