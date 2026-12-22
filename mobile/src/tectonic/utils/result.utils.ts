import { tectonicValueAt, type TectonicGame } from '@sudoku/core'

/** The cells whose given or entry matches the solution. Givens count. */
export function rightCells(game: TectonicGame): number {
  return game.solution.filter((digit, cell) => tectonicValueAt(game, cell) === digit).length
}
