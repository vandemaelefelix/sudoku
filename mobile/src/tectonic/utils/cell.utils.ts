import { findTectonicConflicts, tectonicTouching, tectonicValueAt, type TectonicGame } from '@sudoku/core'
import type { CellFill, CellView, DigitStyle, Shade } from '@/gameKit/utils/cellView.utils'
import { hintFillOf, type HintHighlight } from './hint.utils'
import { DEFAULT_TECTONIC_ASSISTS, type TectonicAssists } from '@/tectonic/constants/assists.constants'

export type { CellFill, CellView, DigitStyle, Shade }

/** The cells that break a rule: a repeat in a region, or a repeat between touching cells (TF-15). */
export function conflictCells(game: TectonicGame): Set<number> {
  const board = game.givens.map((_given, cell) => tectonicValueAt(game, cell))
  return new Set(findTectonicConflicts(game.layout, board).flatMap((conflict) => conflict.cells))
}

/** The shade of each cell for the selected cell. The same number beats the peer shade. The selected cell has no shade: the tile marks it. */
function shades(game: TectonicGame, assists: TectonicAssists): Shade[] {
  const { layout, selected } = game
  const result: Shade[] = game.givens.map(() => 'none')
  if (selected === null) return result
  const touching = assists.neighbours ? tectonicTouching(layout.rows, layout.cols)[selected]! : []
  const region = assists.region ? layout.regions[layout.regionOf[selected]!]! : []
  for (const cell of [...touching, ...region]) result[cell] = 'peer'
  const value = tectonicValueAt(game, selected)
  if (assists.sameNumbers && value !== 0) {
    game.givens.forEach((_given, cell) => {
      if (cell !== selected && tectonicValueAt(game, cell) === value) result[cell] = 'same'
    })
  }
  result[selected] = 'none'
  return result
}

/**
 * The view of each cell, row by row. tints holds one tint index per region. A paused game hides the digits, the
 * selection and the shades, but not the regions. With a hint highlight, the selection and the shades step back (ADR-032).
 */
export function cellViews(
  game: TectonicGame,
  tints: readonly number[],
  paused: boolean,
  assists: TectonicAssists = DEFAULT_TECTONIC_ASSISTS,
  highlight: HintHighlight | null = null,
): CellView[] {
  const { layout } = game
  const conflicts = paused ? new Set<number>() : conflictCells(game)
  const calm = paused || highlight !== null
  const shade = calm ? game.givens.map((): Shade => 'none') : shades(game, assists)
  return game.givens.map((given, cell) => {
    const wrong = conflicts.has(cell)
    return {
      digit: paused ? 0 : tectonicValueAt(game, cell),
      notes: paused || tectonicValueAt(game, cell) !== 0 ? '' : game.notes[cell]!.join(''),
      digitStyle: given !== 0 ? 'given' : wrong ? 'wrong' : 'entry',
      fill: wrong ? 'conflict' : 'plain',
      selected: !calm && game.selected === cell,
      shade: shade[cell]!,
      hintFill: paused ? 'none' : hintFillOf(cell, highlight),
      tint: tints[layout.regionOf[cell]!]!,
    }
  })
}
