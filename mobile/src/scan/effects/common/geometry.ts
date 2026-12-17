import type { Point } from '@/utils/geometry.utils'
import { type Homography, project } from '@/utils/homography.utils'
import { type EffectLattice, SUDOKU_LATTICE } from './lattice'

/** The crossings in rows, from the top-left corner to the bottom-right corner. */
export function intersections(m: Homography, lattice: EffectLattice = SUDOKU_LATTICE): Point[] {
  'worklet'
  const points: Point[] = []
  for (let row = 0; row <= lattice.rows; row++) {
    for (let column = 0; column <= lattice.cols; column++) {
      points.push(project(m, column / lattice.cols, row / lattice.rows))
    }
  }
  return points
}

/** The grid position of crossing `index`, as the share of the width and of the height. */
export function crossingAt(index: number, lattice: EffectLattice): Point {
  'worklet'
  const stride = lattice.cols + 1
  return { x: (index % stride) / lattice.cols, y: Math.floor(index / stride) / lattice.rows }
}

/** True where two box lines cross. A lattice without box lines has none. */
export function isBoxCorner(index: number, lattice: EffectLattice = SUDOKU_LATTICE): boolean {
  'worklet'
  if (lattice.box <= 0) return false
  const stride = lattice.cols + 1
  return (index % stride) % lattice.box === 0 && Math.floor(index / stride) % lattice.box === 0
}

/** margin: in grid coordinates. A point inside the grid plus its margin moves to the nearest side of the margin. */
export function pushOutside(p: Point, m: Homography, inverse: Homography, margin: number): Point {
  'worklet'
  const q = project(inverse, p.x, p.y)
  if (q.x < -margin || q.x > 1 + margin || q.y < -margin || q.y > 1 + margin) return p
  const left = q.x + margin
  const right = 1 + margin - q.x
  const top = q.y + margin
  const bottom = 1 + margin - q.y
  const least = Math.min(left, right, top, bottom)
  if (least === left) return project(m, -margin, q.y)
  if (least === right) return project(m, 1 + margin, q.y)
  if (least === top) return project(m, q.x, -margin)
  return project(m, q.x, 1 + margin)
}
