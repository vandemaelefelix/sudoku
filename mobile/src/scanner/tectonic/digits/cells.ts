import type { Cv, Img, Point } from '@/scanner/tectonic/cv/cv'
import { getPerspectiveTransform, multiply3 } from '@/scanner/tectonic/cv/homography'
import { CELL_SIZE } from './preprocess'

/** The part of the lattice the cutter needs. V: (rows + 1) * (cols + 1) crossings in flat image px, row by row, x then y. */
export type CellGrid = { rows: number; cols: number; V: ArrayLike<number> }

/** Margin around the corner box, in px. The warp repeats the edge of the box, so the box must reach past the cell. */
const BOX_MARGIN = 2

/**
 * One 64 x 64 RGB crop of a cell. The crop runs from crossing to crossing, so it holds the grid lines and the walls (ADR-020).
 * flat: RGB. The box around the cell is copied out and warped on the native side: the pure TS warp needs about 11 ms a cell.
 * Throws when a corner is missing (NaN) or the four corners are not a quad.
 */
export function cutCell(cv: Cv, flat: Img, grid: CellGrid, r: number, c: number): Img {
  'worklet'
  if (flat.channels !== 3) throw new RangeError('the flat image must be RGB')
  const stride = grid.cols + 1
  const at = (rr: number, cc: number): Point => ({
    x: grid.V[(rr * stride + cc) * 2] ?? NaN,
    y: grid.V[(rr * stride + cc) * 2 + 1] ?? NaN,
  })
  const corners = [at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)]
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of corners) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  if (!Number.isFinite(minX + minY + maxX + maxY))
    throw new RangeError(`cell ${r},${c} has a corner that was not placed`)
  const m = getPerspectiveTransform(corners, [
    { x: 0, y: 0 },
    { x: CELL_SIZE, y: 0 },
    { x: CELL_SIZE, y: CELL_SIZE },
    { x: 0, y: CELL_SIZE },
  ])
  const x0 = Math.max(0, Math.floor(minX) - BOX_MARGIN)
  const y0 = Math.max(0, Math.floor(minY) - BOX_MARGIN)
  const x1 = Math.min(flat.width, Math.ceil(maxX) + BOX_MARGIN + 1)
  const y1 = Math.min(flat.height, Math.ceil(maxY) + BOX_MARGIN + 1)
  if (m == null || x1 - x0 < 2 || y1 - y0 < 2) throw new RangeError(`cell ${r},${c} is not a quad inside the image`)
  const width = x1 - x0
  const box = new Uint8Array(width * (y1 - y0) * 3)
  for (let y = y0; y < y1; y++) {
    box.set(flat.data.subarray((y * flat.width + x0) * 3, (y * flat.width + x1) * 3), (y - y0) * width * 3)
  }
  // The box has its own origin, so the matrix first shifts box px to flat px.
  const shifted = multiply3(m, [1, 0, x0, 0, 1, y0, 0, 0, 1])
  return cv.warpPerspective({ data: box, width, height: y1 - y0, channels: 3 }, shifted, CELL_SIZE, CELL_SIZE, {
    border: 'replicate',
  })
}

/** All rows * cols crops, row by row (flat index r * cols + c). */
export function cutCells(cv: Cv, flat: Img, grid: CellGrid): Img[] {
  'worklet'
  const cells: Img[] = []
  for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) cells.push(cutCell(cv, flat, grid, r, c))
  return cells
}
