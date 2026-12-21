/** @jest-environment node */
import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import { getPerspectiveTransform, transformPoints } from '@/scanner/tectonic/cv/homography'
import { loadOpencvJs } from '@/scanner/tectonic/cv/opencvJs.testkit'
import { scanLattice } from '@/scanner/tectonic/grid/pipeline'
import { listEdges, measureEdges } from './edges'
import { DEFAULT_SETTINGS } from '@/scanner/tectonic/grid/settings'
import { type RegionCell } from './regions'
import { readBoard, readWalls } from './read'
import { DIGIT_CLASSES, KIND_CLASSES } from '@/scanner/classifier'

jest.setTimeout(60000)

let cv: Cv
beforeAll(async () => {
  cv = (await loadOpencvJs()).cv
})

const W = 900
const H = 1100
const CELL = 60
const X0 = 150
const Y0 = 200

/** A region map, one letter per cell. */
const MAP = ['AABBB', 'ACCBD', 'ACEED', 'FFEGD', 'FHHGG', 'FHIII']
const ROWS = MAP.length
const COLS = MAP[0]!.length

/**
 * A grey-white page with a grid: thin lines, thick lines where two neighbouring cells are in different regions, thick border.
 * `dashed`: a wall on this edge ("r,c|r,c") is drawn as dashes.
 */
function photo(map: string[], dashed: string[] = []): Img {
  const rows = map.length
  const cols = map[0]!.length
  const data = new Uint8Array(W * H * 3).fill(235)
  const ink = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    data.fill(30, (y * W + x) * 3, (y * W + x) * 3 + 3)
  }
  const hLine = (y: number, xa: number, xb: number, half: number, dash = false) => {
    for (let x = xa; x <= xb; x++)
      if (!dash || Math.floor((x - xa) / 6) % 2 === 0) for (let d = -half; d <= half; d++) ink(x, y + d)
  }
  const vLine = (x: number, ya: number, yb: number, half: number, dash = false) => {
    for (let y = ya; y <= yb; y++)
      if (!dash || Math.floor((y - ya) / 6) % 2 === 0) for (let d = -half; d <= half; d++) ink(x + d, y)
  }
  const x1 = X0 + cols * CELL
  const y1 = Y0 + rows * CELL
  for (let r = 0; r <= rows; r++) hLine(Y0 + r * CELL, X0 - 3, x1 + 3, r === 0 || r === rows ? 3 : 1)
  for (let c = 0; c <= cols; c++) vLine(X0 + c * CELL, Y0 - 3, y1 + 3, c === 0 || c === cols ? 3 : 1)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols && map[r]![c] !== map[r]![c + 1]) {
        const x = X0 + (c + 1) * CELL
        vLine(x, Y0 + r * CELL - 3, Y0 + (r + 1) * CELL + 3, 3, dashed.includes(`${r},${c}|${r},${c + 1}`))
      }
      if (r + 1 < rows && map[r]![c] !== map[r + 1]![c]) {
        const y = Y0 + (r + 1) * CELL
        hLine(y, X0 + c * CELL - 3, X0 + (c + 1) * CELL + 3, 3, dashed.includes(`${r},${c}|${r + 1},${c}`))
      }
    }
  }
  return { data, width: W, height: H, channels: 3 }
}

const quad = (cols: number, rows: number) => [
  { x: X0 - 3, y: Y0 - 3 },
  { x: X0 + cols * CELL + 3, y: Y0 - 3 },
  { x: X0 + cols * CELL + 3, y: Y0 + rows * CELL + 3 },
  { x: X0 - 3, y: Y0 + rows * CELL + 3 },
]

/** The regions of a map as a canonical text. */
function expectedRegions(map: string[]): string {
  const byLetter = new Map<string, string[]>()
  map.forEach((line, r) =>
    [...line].forEach((letter, c) => byLetter.set(letter, [...(byLetter.get(letter) ?? []), `${r},${c}`])),
  )
  return [...byLetter.values()]
    .map((cells) => cells.join(' '))
    .sort()
    .join(' / ')
}
const canon = (regions: RegionCell[][]) =>
  regions
    .map((g) => g.map(([r, c]) => `${r},${c}`).join(' '))
    .sort()
    .join(' / ')

const lattice = (scan: ReturnType<typeof scanLattice>) => ({
  rows: scan.lattice.rows,
  cols: scan.lattice.cols,
  V: scan.lattice.V,
  medianArea: scan.lattice.stats.medianArea,
})

describe('readWalls on a synthetic board', () => {
  it('reads the regions of a straight board', () => {
    const scan = scanLattice(cv, photo(MAP), quad(COLS, ROWS))
    const result = readWalls(cv, scan.flat, lattice(scan))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(canon(result.walls.regions)).toBe(expectedRegions(MAP))
    expect(result.walls.edges).toHaveLength(ROWS * (COLS - 1) + (ROWS - 1) * COLS)
    expect(result.walls.uncertain).toEqual([])
  })

  it('reads the regions of a board that the camera sees at a slant', () => {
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
    const slanted = cv.warpPerspective(photo(MAP), m, W, H, { border: 'replicate' })
    const scan = scanLattice(cv, slanted, transformPoints(m, quad(COLS, ROWS)))
    const result = readWalls(cv, scan.flat, lattice(scan))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(canon(result.walls.regions)).toBe(expectedRegions(MAP))
  })

  it('gives a dashed wall a lower confidence than a solid wall', () => {
    const dashed = '1,2|1,3'
    const scan = scanLattice(cv, photo(MAP, [dashed]), quad(COLS, ROWS))
    const result = readWalls(cv, scan.flat, lattice(scan))
    const walls = result.walls!
    const at = (e: { r: number; c: number; down: boolean }) =>
      walls.edges.find((x) => x.r === e.r && x.c === e.c && x.down === e.down)!
    const dashedEdge = at({ r: 1, c: 2, down: false })
    const solid = at({ r: 0, c: 1, down: false })
    expect(solid.thick).toBe(true)
    expect(dashedEdge.confidence).toBeLessThan(solid.confidence)
  })

  it('fails with the measured edges when a region has more than 9 cells', () => {
    const map = ['AAABBB', 'AAABBB', 'AAABBB', 'AAABBB']
    const scan = scanLattice(cv, photo(map), quad(6, 4))
    const result = readWalls(cv, scan.flat, lattice(scan))
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.reason).toContain('12 cells')
    expect(result.walls?.edges.filter((e) => e.thick)).toHaveLength(4)
  })

  it('keeps an isolated 1-cell wall in wallGray on a 20x20 grid', () => {
    // No thin ink lines: with LINE_KERNEL_SHARE = 0.08 (1.6 cells at 20x20), a 1-cell wall was erased to 0.
    const rows = 20
    const cols = 20
    const cell = 50
    const pad = 20
    const dim = rows * cell + 2 * pad
    const data = new Uint8Array(dim * dim * 3).fill(235)
    const wall = (x0: number, y0: number, x1: number, y1: number) => {
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) data.fill(30, (y * dim + x) * 3, (y * dim + x) * 3 + 3)
    }
    const x1 = pad + cols * cell
    const y1 = pad + rows * cell
    wall(pad - 3, pad - 3, x1 + 3, pad + 3)
    wall(pad - 3, y1 - 3, x1 + 3, y1 + 3)
    wall(pad - 3, pad - 3, pad + 3, y1 + 3)
    wall(x1 - 3, pad - 3, x1 + 3, y1 + 3)
    const isolatedX = pad + 5 * cell
    wall(isolatedX - 3, pad + 5 * cell - 3, isolatedX + 3, pad + 6 * cell + 3)
    const V = new Float64Array((rows + 1) * (cols + 1) * 2)
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        const i = (r * (cols + 1) + c) * 2
        V[i] = pad + c * cell
        V[i + 1] = pad + r * cell
      }
    const { low } = measureEdges(
      cv,
      { data, width: dim, height: dim, channels: 3 },
      { rows, cols, V, medianArea: cell * cell },
      DEFAULT_SETTINGS,
    )
    const index = listEdges(rows, cols).findIndex((e) => e.r === 5 && e.c === 4 && !e.down)
    expect(low[index]).toBeGreaterThan(5)
  })

  it('fails instead of throwing when no edge can be measured', () => {
    const blank: Img = { data: new Uint8Array(100 * 100 * 3).fill(235), width: 100, height: 100, channels: 3 }
    const V = new Float64Array(3 * 3 * 2).fill(NaN)
    expect(readWalls(cv, blank, { rows: 2, cols: 2, V, medianArea: 400 }).ok).toBe(false)
  })
})

describe('readBoard', () => {
  const model = {
    inputs: [{ shape: [81, 32, 32, 1], dataType: 'float32' }],
    outputs: [{ shape: [81, 10] }, { shape: [81, 4] }],
    runSync: () => [new Float32Array(81 * DIGIT_CLASSES).buffer, new Float32Array(81 * KIND_CLASSES.length).buffer],
  }

  it('returns the regions and the digits as plain data', () => {
    const scan = scanLattice(cv, photo(MAP), quad(COLS, ROWS))
    const result = readBoard(cv, scan, model, { digit: 0, kind: 1 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(canon(result.board.regions)).toBe(expectedRegions(MAP))
    expect(result.board.givens).toHaveLength(ROWS * COLS)
    expect(result.board.entries).toHaveLength(ROWS * COLS)
  })

  it('keeps the walls when the digit step fails', () => {
    const scan = scanLattice(cv, photo(MAP), quad(COLS, ROWS))
    const result = readBoard(cv, scan, { ...model, runSync: () => [] }, { digit: 0, kind: 1 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.walls?.regions).toHaveLength(9)
  })
})
