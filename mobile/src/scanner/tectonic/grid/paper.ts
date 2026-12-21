import { getPerspectiveTransform } from '@/scanner/tectonic/cv/homography'
import type { Cv, Img, Point } from '@/scanner/tectonic/cv/cv'
import type { Lattice } from '@/scanner/tectonic/types'

/** The pixels per cell of the paper image. A larger grid gets fewer, so the image stays small. */
export const PAPER_CELL_PX = 96
export const PAPER_MAX_SIDE = 1200
export const PAPER_MIN_CELL_PX = 16

/**
 * The paper of a scan for the check crops of the correction screen: the lattice, straightened. Cell (r, c) is the tile at
 * (c * cellPx, r * cellPx), so the screen cuts a cell or an edge with plain arithmetic. data: RGBA with full alpha, width * height * 4 bytes, the form Skia reads. The scan makes it on its own thread, so the screen
 * stays free.
 * The image stays in memory (SUD-02).
 */
export type PaperImage = { data: Uint8Array; width: number; height: number; cellPx: number }

function toRgba(image: Img): Uint8Array {
  'worklet'
  const count = image.width * image.height
  const rgba = new Uint8Array(count * 4)
  const step = image.channels
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) rgba[i * 4 + k] = image.data[i * step + (step === 1 ? 0 : k)] ?? 0
    rgba[i * 4 + 3] = 255
  }
  return rgba
}

/** The flat image warped so that the four outer crossings of the lattice become the corners. Null when a corner is missing. */
export function paperImage(cv: Cv, flat: Img, lattice: Lattice): PaperImage | null {
  'worklet'
  const { rows, cols, V } = lattice
  if (rows < 1 || cols < 1) return null
  const at = (r: number, c: number): Point => ({ x: V[(r * (cols + 1) + c) * 2]!, y: V[(r * (cols + 1) + c) * 2 + 1]! })
  const corners = [at(0, 0), at(0, cols), at(rows, cols), at(rows, 0)]
  if (corners.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null
  const cellPx = Math.max(PAPER_MIN_CELL_PX, Math.min(PAPER_CELL_PX, Math.floor(PAPER_MAX_SIDE / Math.max(rows, cols))))
  const width = cols * cellPx
  const height = rows * cellPx
  const matrix = getPerspectiveTransform(corners, [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ])
  if (matrix === null) return null
  const warped = cv.warpPerspective(flat, matrix, width, height, { border: 'replicate' })
  return { data: toRgba(warped), width, height, cellPx }
}
