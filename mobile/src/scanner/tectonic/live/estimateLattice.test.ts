/** @jest-environment node */
// estimateLattice on synthetic frames.
import type { Cv, Img, Quad } from '@/scanner/tectonic/cv/cv'
import { loadOpencvJs } from '@/scanner/tectonic/cv/opencvJs.testkit'
import { estimateLattice } from './estimateLattice'

let cv: Cv
beforeAll(async () => {
  cv = (await loadOpencvJs()).cv
})

const W = 360
const H = 640

/** Paper (230) with a rows x cols grid of 2 px lines (40) in the box, a thick outer border, and a "digit" blob in some cells. */
function gridFrame(rows: number, cols: number, x0: number, y0: number, x1: number, y1: number): Img {
  const data = new Uint8Array(W * H).fill(230)
  const ink = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < W && y < H) data[Math.round(y) * W + Math.round(x)] = 40
  }
  for (let r = 0; r <= rows; r++) {
    const y = y0 + ((y1 - y0) * r) / rows
    const t = r === 0 || r === rows ? 3 : 1
    for (let x = x0 - t; x <= x1 + t; x++) for (let d = -t; d <= t; d++) ink(x, y + d)
  }
  for (let c = 0; c <= cols; c++) {
    const x = x0 + ((x1 - x0) * c) / cols
    const t = c === 0 || c === cols ? 3 : 1
    for (let y = y0 - t; y <= y1 + t; y++) for (let d = -t; d <= t; d++) ink(x + d, y)
  }
  const cw = (x1 - x0) / cols
  const ch = (y1 - y0) / rows
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if ((r + c) % 2) continue
      const cx = x0 + (c + 0.5) * cw
      const cy = y0 + (r + 0.5) * ch
      for (let y = -ch * 0.25; y <= ch * 0.25; y++) for (let x = -2; x <= 2; x++) ink(cx + x, cy + y)
      for (let x = -cw * 0.15; x <= cw * 0.15; x++) for (let y = -1; y <= 1; y++) ink(cx + x, cy - ch * 0.25 + y)
    }
  return { data, width: W, height: H, channels: 1 }
}

const box = (x0: number, y0: number, x1: number, y1: number): Quad => [
  { x: x0 / W, y: y0 / H },
  { x: x1 / W, y: y0 / H },
  { x: x1 / W, y: y1 / H },
  { x: x0 / W, y: y1 / H },
]

it.each([
  [8, 5],
  [5, 4],
  [9, 7],
  [4, 9],
  [16, 16],
  [20, 20],
])('finds %i x %i and its crossings within 1 px', (rows, cols) => {
  const [x0, y0, x1, y1] = rows > 12 ? [30, 170, 330, 470] : [60, 150, 300, 480]
  // the quad is the outer edge of the thick border, as the live outline sees it
  const e = estimateLattice(cv, gridFrame(rows, cols, x0, y0, x1, y1), box(x0 - 3, y0 - 3, x1 + 3, y1 + 3))
  expect(e).not.toBeNull()
  expect([e!.rows, e!.cols]).toEqual([rows, cols])
  expect(e!.crossings.length).toBe((rows + 1) * (cols + 1) * 2)
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const i = (r * (cols + 1) + c) * 2
      expect(Math.abs(e!.crossings[i]! * W - (x0 + ((x1 - x0) * c) / cols))).toBeLessThan(1)
      expect(Math.abs(e!.crossings[i + 1]! * H - (y0 + ((y1 - y0) * r) / rows))).toBeLessThan(1)
    }
})

it('returns null on blank paper and for a tiny quad', () => {
  const blank: Img = { data: new Uint8Array(W * H).fill(230), width: W, height: H, channels: 1 }
  expect(estimateLattice(cv, blank, box(60, 150, 300, 480))).toBeNull()
  expect(estimateLattice(cv, gridFrame(8, 5, 60, 150, 300, 480), box(100, 200, 110, 210))).toBeNull()
})
