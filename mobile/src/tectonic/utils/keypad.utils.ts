import type { TectonicLayout } from '@sudoku/core'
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
