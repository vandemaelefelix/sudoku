import { createTectonicGame, generateTectonic, selectTectonic, tectonicValueAt, type TectonicGame } from '@sudoku/core'

/** The size of the preview grid. The 5 x 4 puzzle of seed 1 is the same on every device. */
const PREVIEW_ROWS = 5
const PREVIEW_COLS = 4
const PREVIEW_SEED = 1

/**
 * The game of the settings preview: a small puzzle with the cell selected that has the most twins of its digit, so
 * the same-number assist has cells to shade.
 */
export function previewGame(): TectonicGame {
  const game = createTectonicGame(generateTectonic(PREVIEW_SEED, PREVIEW_ROWS, PREVIEW_COLS, 'easy'))
  const twins = (cell: number) => {
    const digit = tectonicValueAt(game, cell)
    return digit === 0 ? -1 : game.givens.filter((_given, other) => tectonicValueAt(game, other) === digit).length
  }
  let best = 0
  game.givens.forEach((_given, cell) => {
    if (twins(cell) > twins(best)) best = cell
  })
  return selectTectonic(game, best)
}
