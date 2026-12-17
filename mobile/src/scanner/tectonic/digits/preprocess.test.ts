import type { Img } from '@/scanner/tectonic/cv/cv'
import { preprocessCells as sudokuPreprocess } from '@/scanner/preprocess'
import { CELL_BYTES, CELL_SIZE, CELLS, INPUT_LENGTH, INPUT_SIZE, packBatch, preprocessCells } from './preprocess'

function noise(length: number): Uint8Array {
  const out = new Uint8Array(length)
  let state = 12345
  for (let i = 0; i < length; i++) {
    state = (state * 1103515245 + 12345) % 2147483648
    out[i] = state >> 16
  }
  return out
}

function cell(value: number): Img {
  return { data: new Uint8Array(CELL_BYTES).fill(value), width: CELL_SIZE, height: CELL_SIZE, channels: 3 }
}

describe('preprocessCells', () => {
  it('gives the values of the Sudoku scanner', () => {
    const cells = noise(CELLS * CELL_BYTES)
    const mine = preprocessCells(cells)
    const sudoku = sudokuPreprocess(cells)
    expect(mine).toHaveLength(INPUT_LENGTH)
    let worst = 0
    for (let i = 0; i < mine.length; i++) worst = Math.max(worst, Math.abs((mine[i] ?? 0) - (sudoku[i] ?? 0)))
    expect(worst).toBeLessThan(1e-6)
  })

  it('reads only the first `count` cells: the others stay 0, like white cells', () => {
    const cells = new Uint8Array(CELLS * CELL_BYTES).fill(255)
    cells.set(noise(CELL_BYTES), 0)
    const part = preprocessCells(cells, 1)
    const full = preprocessCells(cells)
    expect(part).toEqual(full)
    expect(part.subarray(INPUT_SIZE * INPUT_SIZE).every((v) => v === 0)).toBe(true)
  })

  it('rejects a buffer that is not 81 cells', () => {
    expect(() => preprocessCells(new Uint8Array(10))).toThrow(RangeError)
  })
})

describe('packBatch', () => {
  it('copies the cells from `start` and pads the rest with white', () => {
    const cells = [cell(10), cell(20), cell(30)]
    const packed = packBatch(cells, 1)
    expect(packed).toHaveLength(CELLS * CELL_BYTES)
    expect(packed[0]).toBe(20)
    expect(packed[CELL_BYTES]).toBe(30)
    expect(packed[2 * CELL_BYTES]).toBe(255)
  })

  it('rejects a cell that is not 64 x 64 RGB', () => {
    const small: Img = { data: new Uint8Array(12), width: 2, height: 2, channels: 3 }
    expect(() => packBatch([small], 0)).toThrow(RangeError)
  })
})
