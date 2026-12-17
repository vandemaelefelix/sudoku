import { invert3, multiply3 } from '@/scanner/tectonic/cv/homography'
import type { Cv, Img, Mat3, Point } from '@/scanner/tectonic/cv/cv'
import type { Lattice } from '@/scanner/tectonic/types'
import { flattenPadded, orderCorners, perspectiveTransform32 } from './flatten'
import { findLattice } from './lattice'
import { trimToBorder } from './lines'
import { findQuads, normalizeLighting } from './outline'
import { DEFAULT_SETTINGS, type Settings } from './settings'

/** The lattice of one grid in a photo. */
export type LatticeScan = {
  /** The outline that was flattened (photo px, top-left, top-right, bottom-right, bottom-left). */
  quad: Point[]
  /** The trimmed flat image, and the matrix from photo px to its px. */
  flat: Img
  toFlat: Mat3
  lattice: Lattice
  /** The outer crossings of the lattice in photo px (same order as quad), or null when one is missing. */
  corners: Point[] | null
}

/**
 * Flatten `quad`, trim at the thick border and find the lattice. With the outline `contour` the crop widens to the whole contour.
 * Throws when a stage cannot go on.
 */
export function scanLattice(
  cv: Cv,
  image: Img,
  quad: Point[],
  s: Settings = DEFAULT_SETTINGS,
  contour?: Point[] | null,
): LatticeScan {
  'worklet'
  const padded = flattenPadded(cv, image, quad, s.pad, contour ?? undefined, s.flatLongSide)
  let flat = padded.image
  let matrix = padded.matrix
  if (s.trim) {
    // The trim must not cut into a grid whose bent border bulges past the straight cut.
    const inner = contour ? perspectiveTransform32(matrix, contour) : null
    const { image: trimmed, box } = trimToBorder(cv, flat, inner)
    flat = trimmed
    matrix = multiply3([1, 0, -box.left, 0, 1, -box.top, 0, 0, 1], matrix)
  }
  const lattice = findLattice(cv, flat, s)
  const { rows, cols, V } = lattice
  const at = (r: number, c: number): Point => ({ x: V[(r * (cols + 1) + c) * 2]!, y: V[(r * (cols + 1) + c) * 2 + 1]! })
  const outer = [at(0, 0), at(0, cols), at(rows, cols), at(rows, 0)]
  const inverse = invert3(matrix)
  const corners =
    inverse && !outer.some((p) => Number.isNaN(p.x) || Number.isNaN(p.y))
      ? perspectiveTransform32(inverse, outer)
      : null
  return { quad: orderCorners(quad), flat, toFlat: matrix, lattice, corners }
}

/** Find the grid in a photo (the best outline candidate, loose outlines too), then its lattice. Null when no outline is found. */
export function scanPhoto(cv: Cv, image: Img, s: Settings = DEFAULT_SETTINGS): LatticeScan | null {
  'worklet'
  const source = s.normalize ? normalizeLighting(cv, image) : image
  const [best] = findQuads(cv, source, s, true)
  if (!best) return null
  return scanLattice(cv, source, best.quad, s, best.contour)
}
