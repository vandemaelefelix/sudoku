import { delaysForCells } from '@/utils/pulse.utils'

/** One delay in ms for each cell: stepMs for each row and column step away from the centre cell. */
export function solvedDelays(rows: number, cols: number, stepMs: number): number[] {
  const count = rows * cols
  const centre = Math.floor(rows / 2) * cols + Math.floor(cols / 2)
  const cells = Array.from({ length: count }, (_, cell) => cell)
  return delaysForCells(count, cols, centre, cells, stepMs)
}
