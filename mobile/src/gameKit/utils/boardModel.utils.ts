import type { TectonicLayout } from '@sudoku/core'
import type { BoardEdges } from './boardLines.utils'

/** The shape of a board: regionOf[i] is the region of cell i, counted row by row. */
export type BoardModel = { rows: number; cols: number; regionOf: readonly number[] }

/** A square board of side boxRows * boxCols, with boxes boxRows tall and boxCols wide. Regions run row by row. */
function buildSudokuBoard(boxRows: number, boxCols: number): BoardModel {
  const side = boxRows * boxCols
  const regionOf: number[] = []
  for (let r = 0; r < side; r++) {
    for (let c = 0; c < side; c++) regionOf.push(Math.floor(r / boxRows) * boxRows + Math.floor(c / boxCols))
  }
  return { rows: side, cols: side, regionOf }
}

// The 9 x 9 model keeps its identity, so a memo that depends on it does not run again.
const STANDARD = buildSudokuBoard(3, 3)

export function sudokuBoard(boxRows = 3, boxCols = 3): BoardModel {
  return boxRows === 3 && boxCols === 3 ? STANDARD : buildSudokuBoard(boxRows, boxCols)
}

/** The caller keeps the identity: it memoises the result per layout. */
export function tectonicBoard(layout: TectonicLayout): BoardModel {
  return { rows: layout.rows, cols: layout.cols, regionOf: layout.regionOf }
}

/** The edges between the cells: a wall where two regions meet, a thin line inside a region. */
export function boardEdges(model: BoardModel): BoardEdges {
  const { rows, cols, regionOf } = model
  const edges: { r: number; c: number; down: boolean }[] = []
  const thick: boolean[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = r * cols + c
      if (c < cols - 1) {
        edges.push({ r, c, down: false })
        thick.push(regionOf[cell] !== regionOf[cell + 1])
      }
      if (r < rows - 1) {
        edges.push({ r, c, down: true })
        thick.push(regionOf[cell] !== regionOf[cell + cols])
      }
    }
  }
  return { rows, cols, edges, thick }
}
