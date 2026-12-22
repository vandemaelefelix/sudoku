/** @jest-environment node */
import type { Img } from '@/scanner/tectonic/cv/cv'
import { loadOpencvJs } from '@/scanner/tectonic/cv/opencvJs.testkit'
import { type CellGrid, cutCell, cutCells } from './cells'
import { CELL_SIZE } from './preprocess'

const PITCH = 100
const ORIGIN = 10
const ROWS = 2
const COLS = 3

/** A flat image of a ROWS x COLS lattice. Cell (r, c) is gray 60 + 20 * (r * COLS + c). The lines between the cells are black. */
function flatImage(): { flat: Img; grid: CellGrid } {
  const width = COLS * PITCH + 2 * ORIGIN
  const height = ROWS * PITCH + 2 * ORIGIN
  const data = new Uint8Array(width * height * 3).fill(255)
  for (let y = ORIGIN; y < ORIGIN + ROWS * PITCH; y++) {
    for (let x = ORIGIN; x < ORIGIN + COLS * PITCH; x++) {
      const r = Math.floor((y - ORIGIN) / PITCH)
      const c = Math.floor((x - ORIGIN) / PITCH)
      const line = (y - ORIGIN) % PITCH < 4 || (x - ORIGIN) % PITCH < 4
      data.fill(line ? 0 : 60 + 20 * (r * COLS + c), (y * width + x) * 3, (y * width + x) * 3 + 3)
    }
  }
  const V = new Float64Array((ROWS + 1) * (COLS + 1) * 2)
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      V[(r * (COLS + 1) + c) * 2] = ORIGIN + c * PITCH
      V[(r * (COLS + 1) + c) * 2 + 1] = ORIGIN + r * PITCH
    }
  }
  return { flat: { data, width, height, channels: 3 }, grid: { rows: ROWS, cols: COLS, V } }
}

const pixel = (cell: Img, x: number, y: number) => cell.data[(y * cell.width + x) * 3]

describe('cutCells', () => {
  it('cuts one 64 x 64 crop for each cell, row by row, from crossing to crossing', async () => {
    const { cv } = await loadOpencvJs()
    const { flat, grid } = flatImage()
    const cells = cutCells(cv, flat, grid)
    expect(cells).toHaveLength(ROWS * COLS)
    cells.forEach((cell, n) => {
      expect([cell.width, cell.height, cell.channels]).toEqual([CELL_SIZE, CELL_SIZE, 3])
      expect(pixel(cell, 32, 32)).toBe(60 + 20 * n)
      // The crop starts on the grid line, so the walls are in the input.
      expect(pixel(cell, 1, 32)).toBe(0)
      expect(pixel(cell, 32, 1)).toBe(0)
    })
  })

  it('cuts a cell on the edge of the image', async () => {
    const { cv } = await loadOpencvJs()
    const { flat, grid } = flatImage()
    const last = cutCell(cv, flat, grid, ROWS - 1, COLS - 1)
    expect(pixel(last, 32, 32)).toBe(60 + 20 * (ROWS * COLS - 1))
  })

  it('throws for a corner that is not placed', async () => {
    const { cv } = await loadOpencvJs()
    const { flat, grid } = flatImage()
    const V = Float64Array.from(grid.V)
    V[0] = NaN
    expect(() => cutCell(cv, flat, { ...grid, V }, 0, 0)).toThrow(RangeError)
  })

  it('throws for a flat image that is not RGB', async () => {
    const { cv } = await loadOpencvJs()
    const { flat, grid } = flatImage()
    const gray: Img = {
      data: new Uint8Array(flat.width * flat.height),
      width: flat.width,
      height: flat.height,
      channels: 1,
    }
    expect(() => cutCell(cv, gray, grid, 0, 0)).toThrow(RangeError)
  })
})
