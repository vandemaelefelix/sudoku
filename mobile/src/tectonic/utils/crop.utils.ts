/** A dot on the frame, 0 to 1 across it. */
type Mark = { x: number; y: number }

/** The window of the paper crop for one item: where it starts and how many cells it shows. All in cells of the grid. */
export type CropWindow = { at: { x: number; y: number }; span: number; marks: readonly Mark[] }

/** One cell fills the frame. The 4 corner dots frame the cell. */
export function cellWindow(row: number, col: number): CropWindow {
  return {
    at: { x: col, y: row },
    span: 1,
    marks: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
  }
}

/**
 * The window of an edge: 2 cells wide, centred on the middle of the edge, so the two cells that it separates show whole. The 2
 * dots sit on the two crossings that the edge joins, and the paper line between them stays free. down: the edge below the cell
 * (r, c), a horizontal line. Otherwise the edge to the right of it, a vertical line.
 */
export function edgeWindow(row: number, col: number, down: boolean): CropWindow {
  if (down) {
    return {
      at: { x: col - 0.5, y: row },
      span: 2,
      marks: [
        { x: 0.25, y: 0.5 },
        { x: 0.75, y: 0.5 },
      ],
    }
  }
  return {
    at: { x: col, y: row - 0.5 },
    span: 2,
    marks: [
      { x: 0.5, y: 0.25 },
      { x: 0.5, y: 0.75 },
    ],
  }
}
