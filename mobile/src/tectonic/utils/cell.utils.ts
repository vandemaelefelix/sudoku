import { findTectonicConflicts, tectonicTouching, tectonicValueAt, type TectonicGame } from '@sudoku/core'
import { hintFillOf, type HintFill, type HintHighlight } from './hint.utils'
import { DEFAULT_TECTONIC_ASSISTS, type TectonicAssists } from '@/tectonic/constants/assists.constants'

/** A wall (thick) lies between two regions. A line (thin) lies inside one region. */
export type Edge = 'none' | 'line' | 'wall'

export type CellFill = 'plain' | 'conflict'

/** The assist shade of a cell: the region or the touching cells (peer), or the cells with the selected number (same). */
export type Shade = 'none' | 'peer' | 'same'

export type DigitStyle = 'given' | 'entry' | 'wrong'

/**
 * What one cell shows. digit 0: no digit. tint: the index into the region tints of the theme.
 * right and bottom: the edge to the next cell. The last column and row have none, because the frame draws the edge.
 */
export type CellView = {
  digit: number
  digitStyle: DigitStyle
  /** The note digits in order, for example "35". Empty on a filled cell and while paused. */
  notes: string
  fill: CellFill
  selected: boolean
  shade: Shade
  /** The fill of a hint role over the tint. */
  hintFill: HintFill
  tint: number
  right: Edge
  bottom: Edge
}

function edge(exists: boolean, differs: boolean): Edge {
  if (!exists) return 'none'
  return differs ? 'wall' : 'line'
}

export function cellEdges(layout: TectonicGame['layout'], cell: number): { right: Edge; bottom: Edge } {
  const row = Math.floor(cell / layout.cols)
  const col = cell % layout.cols
  return {
    right: edge(col < layout.cols - 1, layout.regionOf[cell] !== layout.regionOf[cell + 1]),
    bottom: edge(row < layout.rows - 1, layout.regionOf[cell] !== layout.regionOf[cell + layout.cols]),
  }
}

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
 * selection and the shades, but not the regions.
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
  const shade = paused ? game.givens.map((): Shade => 'none') : shades(game, assists)
  return game.givens.map((given, cell) => {
    const wrong = conflicts.has(cell)
    return {
      digit: paused ? 0 : tectonicValueAt(game, cell),
      notes: paused || tectonicValueAt(game, cell) !== 0 ? '' : game.notes[cell]!.join(''),
      digitStyle: given !== 0 ? 'given' : wrong ? 'wrong' : 'entry',
      fill: wrong ? 'conflict' : 'plain',
      selected: !paused && game.selected === cell,
      shade: shade[cell]!,
      hintFill: paused ? 'none' : hintFillOf(cell, highlight),
      tint: tints[layout.regionOf[cell]!]!,
      ...cellEdges(layout, cell),
    }
  })
}
