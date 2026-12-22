import { sampleSession } from '@/tectonic/sample.testkit'
import { boardEdges, sudokuBoard, tectonicBoard } from './boardModel.utils'

function regionSizes(regionOf: readonly number[]) {
  const sizes = new Map<number, number>()
  for (const region of regionOf) sizes.set(region, (sizes.get(region) ?? 0) + 1)
  return [...sizes.values()]
}

describe('sudokuBoard', () => {
  it('makes 9 regions of 9 cells on a 9 x 9 board and keeps its identity', () => {
    const board = sudokuBoard()
    expect(board.rows).toBe(9)
    expect(board.cols).toBe(9)
    expect(regionSizes(board.regionOf)).toEqual(Array(9).fill(9))
    expect(sudokuBoard()).toBe(board)
  })

  it('makes 6 regions on a 6 x 6 board with 2 x 3 boxes, with walls between the boxes only', () => {
    const board = sudokuBoard(2, 3)
    expect(board.rows).toBe(6)
    expect(regionSizes(board.regionOf)).toEqual(Array(6).fill(6))
    expect(board.regionOf.slice(0, 6)).toEqual([0, 0, 0, 1, 1, 1])
    expect(board.regionOf.slice(12, 18)).toEqual([2, 2, 2, 3, 3, 3])
    const { edges, thick } = boardEdges(board)
    edges.forEach(({ r, c, down }, k) => {
      // A vertical wall lies right of column 2. A horizontal wall lies below row 1 and row 3.
      expect(thick[k]).toBe(down ? r % 2 === 1 : c === 2)
    })
  })
})

describe('boardEdges', () => {
  it('lists the edge right of a cell and below it, none at the frame', () => {
    const { edges } = boardEdges({ rows: 2, cols: 3, regionOf: [0, 0, 1, 0, 0, 1] })
    expect(edges).toHaveLength(7)
  })

  it('gives the edges of the Tectonic sample layout a wall where two regions meet', () => {
    const { layout } = sampleSession()
    const { edges, thick } = boardEdges(tectonicBoard(layout))
    expect(edges.length).toBe(layout.rows * (layout.cols - 1) + (layout.rows - 1) * layout.cols)
    edges.forEach(({ r, c, down }, k) => {
      const cell = r * layout.cols + c
      const other = down ? cell + layout.cols : cell + 1
      expect(thick[k]).toBe(layout.regionOf[cell] !== layout.regionOf[other])
    })
  })
})
