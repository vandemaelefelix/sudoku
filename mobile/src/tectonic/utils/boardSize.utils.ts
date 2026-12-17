import type { TectonicLayout } from '@sudoku/core'
import { FRAME_ALLOWANCE } from '@/tectonic/constants/game.constants'

/** The side of a cell in whole points: the largest square cell for which the grid and its frame fit in the space. 0 before the space is known. */
export function cellSizeIn(
  width: number,
  height: number,
  { rows, cols }: Pick<TectonicLayout, 'rows' | 'cols'>,
  frameAllowance = FRAME_ALLOWANCE,
): number {
  const fit = Math.min((width - frameAllowance) / cols, (height - frameAllowance) / rows)
  return Math.max(0, Math.floor(fit))
}
