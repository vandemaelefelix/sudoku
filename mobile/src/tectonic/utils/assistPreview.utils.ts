import {
  createTectonicGame,
  makeTectonicLayout,
  selectTectonic,
  tectonicValueAt,
  type TectonicGame,
} from '@sudoku/core'
import { PREVIEW_PUZZLE } from '@/tectonic/constants/assistPreview.constants'

/**
 * The game of the settings preview: a small puzzle with the cell selected that has the most twins of its digit, so
 * the same-number assist has cells to shade.
 */
export function previewGame(): TectonicGame {
  const { rows, cols, regionOf, givens, solution } = PREVIEW_PUZZLE
  const game = createTectonicGame({ layout: makeTectonicLayout(rows, cols, regionOf), givens, solution })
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
