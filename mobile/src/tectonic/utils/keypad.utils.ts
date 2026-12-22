import { tectonicValueAt, type TectonicGame, type TectonicLayout } from '@sudoku/core'
import { KEYS_PER_ROW } from '@/tectonic/constants/game.constants'

/** The digits 1 to the largest region size, in rows of KEYS_PER_ROW (TF-11). */
export function keyRows(layout: TectonicLayout): number[][] {
  const largest = Math.max(...layout.regions.map((cells) => cells.length))
  const rows: number[][] = []
  for (let digit = 1; digit <= largest; digit++) {
    if ((digit - 1) % KEYS_PER_ROW === 0) rows.push([])
    rows[rows.length - 1]!.push(digit)
  }
  return rows
}

/**
 * The digits that are complete (TF-16): every region that can hold the digit has it in the right cell. A digit d fits
 * every region of d cells or more, so the test is that each cell with the solution d holds d. A wrong digit does not count.
 */
export function completeDigits(game: TectonicGame): number[] {
  const largest = Math.max(...game.layout.regions.map((cells) => cells.length))
  const complete: number[] = []
  for (let digit = 1; digit <= largest; digit++) {
    const placed = game.solution.every((value, cell) => value !== digit || tectonicValueAt(game, cell) === digit)
    if (placed) complete.push(digit)
  }
  return complete
}
