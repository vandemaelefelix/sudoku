import { findTectonicConflicts, tectonicValueAt, type TectonicGame } from '@sudoku/core'

/** A wall (thick) lies between two regions. A line (thin) lies inside one region. */
export type Edge = 'none' | 'line' | 'wall'

export type CellFill = 'plain' | 'conflict'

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
  tint: number
  right: Edge
  bottom: Edge
}

function edge(exists: boolean, differs: boolean): Edge {
  if (!exists) return 'none'
  return differs ? 'wall' : 'line'
}

/** The cells that break a rule: a repeat in a region, or a repeat between touching cells (TF-15). */
export function conflictCells(game: TectonicGame): Set<number> {
  const board = game.givens.map((_given, cell) => tectonicValueAt(game, cell))
  return new Set(findTectonicConflicts(game.layout, board).flatMap((conflict) => conflict.cells))
}

/**
 * The view of each cell, row by row. tints holds one tint index per region. A paused game hides the digits and the
 * selection, but not the regions.
 */
export function cellViews(game: TectonicGame, tints: readonly number[], paused: boolean): CellView[] {
  const { layout } = game
  const conflicts = paused ? new Set<number>() : conflictCells(game)
  return game.givens.map((given, cell) => {
    const row = Math.floor(cell / layout.cols)
    const col = cell % layout.cols
    const wrong = conflicts.has(cell)
    return {
      digit: paused ? 0 : tectonicValueAt(game, cell),
      notes: paused || tectonicValueAt(game, cell) !== 0 ? '' : game.notes[cell]!.join(''),
      digitStyle: given !== 0 ? 'given' : wrong ? 'wrong' : 'entry',
      fill: wrong ? 'conflict' : 'plain',
      selected: !paused && game.selected === cell,
      tint: tints[layout.regionOf[cell]!]!,
      right: edge(col < layout.cols - 1, layout.regionOf[cell] !== layout.regionOf[cell + 1]),
      bottom: edge(row < layout.rows - 1, layout.regionOf[cell] !== layout.regionOf[cell + layout.cols]),
    }
  })
}
