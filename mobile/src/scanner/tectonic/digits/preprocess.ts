import type { Img } from '@/scanner/tectonic/cv/cv'

// The input steps of the model contract (docs/architecture/00-concepts/model-contract.md): 64 x 64 RGB, BT.601 gray, mean of each
// 2 x 2 block, 1 - g / 255. The Sudoku scanner computes the same values with a matrix product. A test pins both.

export const CELL_SIZE = 64
export const INPUT_SIZE = 32
/** The static batch of the model. */
export const CELLS = 81
export const INPUT_LENGTH = CELLS * INPUT_SIZE * INPUT_SIZE
export const CELL_BYTES = CELL_SIZE * CELL_SIZE * 3

/**
 * cells: CELLS cell images of 64 x 64 RGB, one after the other. Returns the [81, 32, 32, 1] model input. Only the first `count`
 * cells are read. The others stay 0, which is what a white cell gives, so a padded batch is not preprocessed 81 times.
 */
export function preprocessCells(cells: Uint8Array, count: number = CELLS): Float32Array {
  'worklet'
  if (cells.length !== CELLS * CELL_BYTES) {
    throw new RangeError(`expected ${CELLS * CELL_BYTES} bytes of cell images, got ${cells.length}`)
  }
  const used = Math.min(count, CELLS)
  const out = new Float32Array(INPUT_LENGTH)
  const rowBytes = CELL_SIZE * 3
  const scale = 1 / (4 * 255)
  for (let n = 0; n < used; n++) {
    const base = n * CELL_BYTES
    const outBase = n * INPUT_SIZE * INPUT_SIZE
    for (let i = 0; i < INPUT_SIZE; i++) {
      let p = base + i * 2 * rowBytes
      const q = outBase + i * INPUT_SIZE
      for (let k = 0; k < INPUT_SIZE; k++) {
        const below = p + rowBytes
        const red = (cells[p] ?? 0) + (cells[p + 3] ?? 0) + (cells[below] ?? 0) + (cells[below + 3] ?? 0)
        const green = (cells[p + 1] ?? 0) + (cells[p + 4] ?? 0) + (cells[below + 1] ?? 0) + (cells[below + 4] ?? 0)
        const blue = (cells[p + 2] ?? 0) + (cells[p + 5] ?? 0) + (cells[below + 2] ?? 0) + (cells[below + 5] ?? 0)
        out[q + k] = 1 - (0.299 * red + 0.587 * green + 0.114 * blue) * scale
        p += 6
      }
    }
  }
  return out
}

/** Packs cells[start .. start + 81) into one 81-cell buffer. A missing cell is white (255), which the model input sees as 0. */
export function packBatch(cells: Img[], start: number): Uint8Array {
  'worklet'
  const out = new Uint8Array(CELLS * CELL_BYTES).fill(255)
  for (let n = 0; n < CELLS && start + n < cells.length; n++) {
    const cell = cells[start + n]
    if (cell == null || cell.width !== CELL_SIZE || cell.height !== CELL_SIZE || cell.channels !== 3) {
      throw new RangeError(`cell ${start + n} is not 64 x 64 x 3`)
    }
    out.set(cell.data, n * CELL_BYTES)
  }
  return out
}
