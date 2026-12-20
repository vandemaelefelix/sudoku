import type { TectonicLayout } from '@sudoku/core'

/** A line segment: x0, y0, x1, y1 in points. */
export type Segment = readonly [number, number, number, number]

/**
 * The edges between the cells of a board. Edge k lies right of the cell (r, c), or below it when down. thick[k]: a wall (true) or a
 * thin line (false). A Draft has this shape.
 */
export type BoardEdges = {
  rows: number
  cols: number
  edges: readonly { r: number; c: number; down: boolean }[]
  thick: readonly boolean[]
}

/**
 * The place of line i of count along an extent, in points. Without cell, the frame lines (i 0 and count) lie in half the frame
 * width and the others are spaced evenly between them: the transition canvas spaces its lines the same way (`insetUnit`), so its
 * last frame lies exactly under these lines. With cell, the lines lie on the cell boundaries, inside a frame of the given width.
 */
export function lineAt(i: number, count: number, extent: number, frame: number, cell?: number): number {
  'worklet'
  return cell === undefined ? frame / 2 + (i * (extent - frame)) / count : frame + i * cell
}

/** The edges of a game layout: a wall where two regions meet, a thin line inside a region. */
export function layoutEdges(layout: TectonicLayout): BoardEdges {
  const edges: { r: number; c: number; down: boolean }[] = []
  const thick: boolean[] = []
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      const cell = r * layout.cols + c
      if (c < layout.cols - 1) {
        edges.push({ r, c, down: false })
        thick.push(layout.regionOf[cell] !== layout.regionOf[cell + 1])
      }
      if (r < layout.rows - 1) {
        edges.push({ r, c, down: true })
        thick.push(layout.regionOf[cell] !== layout.regionOf[cell + layout.cols])
      }
    }
  }
  return { rows: layout.rows, cols: layout.cols, edges, thick }
}

/**
 * The thin lines and the walls between the cells, on a board of width x height points with a frame of the given width. A wall
 * runs from crossing to crossing, so a path with square caps joins the walls and lines at every crossing. cell: see lineAt.
 */
export function boardSegments(
  board: BoardEdges,
  width: number,
  height: number,
  frame: number,
  cell?: number,
): { thin: Segment[]; walls: Segment[] } {
  const thin: Segment[] = []
  const walls: Segment[] = []
  const x = (i: number) => lineAt(i, board.cols, width, frame, cell)
  const y = (i: number) => lineAt(i, board.rows, height, frame, cell)
  board.edges.forEach(({ r, c, down }, k) => {
    const segment: Segment = down ? [x(c), y(r + 1), x(c + 1), y(r + 1)] : [x(c + 1), y(r), x(c + 1), y(r + 1)]
    ;(board.thick[k] ? walls : thin).push(segment)
  })
  return { thin, walls }
}
