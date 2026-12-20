import { boardSegments, layoutEdges, lineAt } from './boardLines.utils'
import type { Draft } from './correction.utils'

// Two rows, three columns: the edge 0 is right of the cell 0, the edge 1 is below the cell 0, the edge 2 is right of the cell 4.
const draft: Draft = {
  rows: 2,
  cols: 3,
  edges: [
    { r: 0, c: 0, down: false },
    { r: 0, c: 0, down: true },
    { r: 1, c: 1, down: false },
  ],
  thick: [true, false, false],
  digits: [0, 0, 0, 0, 0, 0],
  given: [false, false, false, false, false, false],
  unsureEdges: [],
  unsureCells: [],
}

describe('lineAt', () => {
  it('puts the frame lines in half the frame width and spaces the others evenly between them', () => {
    expect(lineAt(0, 4, 100, 2)).toBe(1)
    expect(lineAt(4, 4, 100, 2)).toBe(99)
    expect(lineAt(2, 4, 100, 2)).toBe(50)
  })
})

it('puts the lines on the cell boundaries when it has a cell size', () => {
  expect(lineAt(0, 4, 108, 4, 25)).toBe(4)
  expect(lineAt(3, 4, 108, 4, 25)).toBe(79)
})

describe('layoutEdges', () => {
  // Two rows, three columns. The regions are the left two columns of both rows (0), and the right column (1).
  const layout = {
    rows: 2,
    cols: 3,
    regionOf: [0, 0, 1, 0, 0, 1],
    regions: [
      [0, 1, 3, 4],
      [2, 5],
    ],
  }

  it('lists the edge right of a cell and the edge below it, and none at the frame', () => {
    const { edges } = layoutEdges(layout as never)
    expect(edges).toHaveLength(7)
    expect(edges.every(({ r, c, down }) => (down ? r < 1 : c < 2))).toBe(true)
  })

  it('makes a wall where two regions meet and a line inside a region', () => {
    const { edges, thick } = layoutEdges(layout as never)
    edges.forEach(({ r, c, down }, k) => {
      const cell = r * 3 + c
      const other = down ? cell + 3 : cell + 1
      expect(thick[k]).toBe(layout.regionOf[cell] !== layout.regionOf[other])
    })
    expect(thick.some(Boolean)).toBe(true)
  })
})

describe('boardSegments', () => {
  const { thin, walls } = boardSegments(draft, 102, 52, 2)

  it('sorts the edges into walls and thin lines', () => {
    expect(walls).toHaveLength(1)
    expect(thin).toHaveLength(2)
  })

  it('runs a vertical wall along the right of its cell, from crossing to crossing', () => {
    // The columns are 100 / 3 apart. The rows are 50 / 2 = 25 apart.
    expect(walls[0]).toEqual([1 + 100 / 3, 1, 1 + 100 / 3, 26])
  })

  it('runs a horizontal line along the bottom of its cell', () => {
    expect(thin[0]).toEqual([1, 26, 1 + 100 / 3, 26])
  })
})
