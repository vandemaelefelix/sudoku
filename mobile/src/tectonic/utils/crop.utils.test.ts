import { cellWindow, edgeWindow } from './crop.utils'

describe('cellWindow', () => {
  it('shows one cell and frames it with the corners', () => {
    const window = cellWindow(2, 3)
    expect(window.at).toEqual({ x: 3, y: 2 })
    expect(window.span).toBe(1)
    expect(window.marks).toHaveLength(4)
  })
})

describe('edgeWindow', () => {
  // The edge below the cell (1, 2) joins the crossings (x 2 to 3, y 2). The window starts at x 1.5, y 1 and shows 2 cells.
  it('centres an edge below a cell and puts the dots on its crossings', () => {
    const { at, span, marks } = edgeWindow(1, 2, true)
    expect(span).toBe(2)
    const crossings = marks.map((mark) => ({ x: at.x + mark.x * span, y: at.y + mark.y * span }))
    expect(crossings).toEqual([
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ])
  })

  it('centres an edge to the right of a cell and puts the dots on its crossings', () => {
    const { at, span, marks } = edgeWindow(1, 2, false)
    const crossings = marks.map((mark) => ({ x: at.x + mark.x * span, y: at.y + mark.y * span }))
    expect(crossings).toEqual([
      { x: 3, y: 1 },
      { x: 3, y: 2 },
    ])
  })
})

// The player judges one line. The paper around it fades.
it('keeps a narrow band from dot to dot clear around an edge', () => {
  expect(edgeWindow(1, 2, true).clear).toEqual({ x: 0.25, y: 0.375, width: 0.5, height: 0.25 })
  expect(edgeWindow(1, 2, false).clear).toEqual({ x: 0.375, y: 0.25, width: 0.25, height: 0.5 })
  expect(cellWindow(1, 2).clear).toBeUndefined()
})
