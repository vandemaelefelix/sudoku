/** @jest-environment node */
import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import { getPerspectiveTransform, transformPoints } from '@/scanner/tectonic/cv/homography'
import { loadOpencvJs } from '@/scanner/tectonic/cv/opencvJs.testkit'
import { scanLattice, scanPhoto } from './pipeline'

jest.setTimeout(30000)

let cv: Cv
beforeAll(async () => {
  cv = (await loadOpencvJs()).cv
})

const W = 900
const H = 1100

/** A grey-white page with a rows x cols grid: 2 px thin lines, 5 px outer border, and a few thick inner walls. */
function photo(rows: number, cols: number, x0: number, y0: number, x1: number, y1: number): Img {
  const data = new Uint8Array(W * H * 3).fill(235)
  const ink = (x: number, y: number) => {
    const px = Math.round(x)
    const py = Math.round(y)
    if (px < 0 || py < 0 || px >= W || py >= H) return
    data.fill(30, (py * W + px) * 3, (py * W + px) * 3 + 3)
  }
  const hLine = (y: number, half: number) => {
    for (let x = x0 - half; x <= x1 + half; x++) for (let d = -half; d <= half; d++) ink(x, y + d)
  }
  const vLine = (x: number, half: number) => {
    for (let y = y0 - half; y <= y1 + half; y++) for (let d = -half; d <= half; d++) ink(x + d, y)
  }
  for (let r = 0; r <= rows; r++) hLine(y0 + ((y1 - y0) * r) / rows, r === 0 || r === rows ? 3 : 1)
  for (let c = 0; c <= cols; c++) vLine(x0 + ((x1 - x0) * c) / cols, c === 0 || c === cols ? 3 : 1)
  // A thick wall in the middle of the grid: it must not change the lattice.
  if (cols > 2) vLine(x0 + ((x1 - x0) * 2) / cols, 3)
  return { data, width: W, height: H, channels: 3 }
}

const box = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0 - 3, y: y0 - 3 },
  { x: x1 + 3, y: y0 - 3 },
  { x: x1 + 3, y: y1 + 3 },
  { x: x0 - 3, y: y1 + 3 },
]

describe.each([
  [5, 5],
  [8, 5],
  [4, 9],
  [7, 7],
  [10, 8],
])('a %i x %i grid', (rows, cols) => {
  const [x0, y0, x1, y1] = [150, 200, 150 + cols * 60, 200 + rows * 60]

  it('scanLattice finds the rows, the columns and the outer corners (within the border width)', () => {
    const scan = scanLattice(cv, photo(rows, cols, x0, y0, x1, y1), box(x0, y0, x1, y1))
    expect([scan.lattice.rows, scan.lattice.cols]).toEqual([rows, cols])
    expect(scan.corners).not.toBeNull()
    const [tl, , br] = scan.corners!
    for (const [found, expected] of [
      [tl!.x, x0],
      [tl!.y, y0],
      [br!.x, x1],
      [br!.y, y1],
    ] as const)
      expect(Math.abs(found - expected)).toBeLessThan(6)
  })

  it('scanPhoto finds the outline first', () => {
    const scan = scanPhoto(cv, photo(rows, cols, x0, y0, x1, y1))
    expect(scan).not.toBeNull()
    expect([scan!.lattice.rows, scan!.lattice.cols]).toEqual([rows, cols])
  })
})

it('finds a 7 x 6 grid that the camera sees at a slant (perspective and tilt)', () => {
  const [x0, y0, x1, y1] = [150, 200, 510, 620]
  const flat = photo(7, 6, x0, y0, x1, y1)
  const from = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: H },
    { x: 0, y: H },
  ]
  const to = [
    { x: 60, y: 40 },
    { x: 820, y: 110 },
    { x: 860, y: 1040 },
    { x: 20, y: 980 },
  ]
  const m = getPerspectiveTransform(from, to)!
  const slanted = cv.warpPerspective(flat, m, W, H, { border: 'replicate' })
  const outer = transformPoints(m, box(x0, y0, x1, y1))
  const scan = scanLattice(cv, slanted, outer)
  expect([scan.lattice.rows, scan.lattice.cols]).toEqual([7, 6])
  const expected = transformPoints(m, [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ])
  scan.corners!.forEach((p, i) => {
    expect(Math.hypot(p.x - expected[i]!.x, p.y - expected[i]!.y)).toBeLessThan(12)
  })
})

it('scanPhoto returns null on a blank page', () => {
  const blank: Img = { data: new Uint8Array(W * H * 3).fill(235), width: W, height: H, channels: 3 }
  expect(scanPhoto(cv, blank)).toBeNull()
})
