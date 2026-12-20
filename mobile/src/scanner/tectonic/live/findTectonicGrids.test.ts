/** @jest-environment node */
import type { Cv } from '@/scanner/tectonic/cv/cv'
import { loadOpencvJs } from '@/scanner/tectonic/cv/opencvJs.testkit'
import { findTectonicGrids, SUDOKU_FINDER, TECTONIC_FINDER } from './findTectonicGrids'

jest.setTimeout(30000)

let cv: Cv
beforeAll(async () => {
  cv = (await loadOpencvJs()).cv
})

const W = 360
const H = 480

type Box = { x0: number; y0: number; x1: number; y1: number }

/** A white frame with dark filled boxes. */
function frame(boxes: Box[]) {
  const data = new Uint8Array(W * H * 3).fill(235)
  for (const { x0, y0, x1, y1 } of boxes) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) data.fill(30, (y * W + x) * 3, (y * W + x) * 3 + 3)
  }
  return data
}

/** The outline of a rectangle, 2 px wide, with the lines of a 5 x 5 grid inside. */
function grid(x0: number, y0: number, x1: number, y1: number): Box[] {
  const boxes: Box[] = [
    { x0, y0, x1, y1: y0 + 1 },
    { x0, y0: y1 - 1, x1, y1 },
    { x0, y0, x1: x0 + 1, y1 },
    { x0: x1 - 1, y0, x1, y1 },
  ]
  for (let i = 1; i < 5; i++) {
    const x = x0 + Math.round(((x1 - x0) * i) / 5)
    const y = y0 + Math.round(((y1 - y0) * i) / 5)
    boxes.push({ x0: x, y0, x1: x, y1 }, { x0, y0: y, x1, y1: y })
  }
  return boxes
}

const near = (value: number, target: number) => Math.abs(value * W - target) < 6

it('finds a plain grid, as the Sudoku settings do', () => {
  const pixels = frame(grid(60, 100, 300, 380))
  for (const settings of [SUDOKU_FINDER, TECTONIC_FINDER]) {
    const found = findTectonicGrids(cv, pixels, W, H, settings)
    expect(found.length).toBeGreaterThan(0)
    expect(near(found[0]!.quad[0].x, 60)).toBe(true)
    expect(near(found[0]!.quad[2].x, 300)).toBe(true)
  }
})

it('finds a grid whose outline has a tab that a wall or a digit leaves outside it', () => {
  // The tab is 30 px wide: the Sudoku epsilon of 2 % keeps its corners, so the contour has 6 corners.
  const pixels = frame([...grid(60, 100, 300, 380), { x0: 301, y0: 230, x1: 330, y1: 250 }])
  expect(findTectonicGrids(cv, pixels, W, H, SUDOKU_FINDER)).toEqual([])
  const found = findTectonicGrids(cv, pixels, W, H, TECTONIC_FINDER)
  expect(found).toHaveLength(1)
  expect(near(found[0]!.quad[2].x, 300)).toBe(true)
})

it('finds a grid inside a larger outline, such as the edge of the page', () => {
  const page = grid(10, 20, 345, 470).slice(0, 4)
  const pixels = frame([...page, ...grid(80, 120, 280, 360)])
  const found = findTectonicGrids(cv, pixels, W, H, TECTONIC_FINDER)
  expect(found.some((g) => near(g.quad[0].x, 80) && near(g.quad[2].x, 280))).toBe(true)
  const sudoku = findTectonicGrids(cv, pixels, W, H, SUDOKU_FINDER)
  expect(sudoku.some((g) => near(g.quad[0].x, 80))).toBe(false)
})

it('finds nothing in an empty frame', () => {
  expect(findTectonicGrids(cv, frame([]), W, H, TECTONIC_FINDER)).toEqual([])
})
