import {
  type BoardEdges,
  boardSegments,
  insideFrame,
  isOpaque,
  lineAt,
  lineRects,
  lineWidths,
} from './boardLines.utils'
import { cobalt } from '@/theme/themes/cobalt'

// Two rows, three columns: the edge 0 is right of the cell 0, the edge 1 is below the cell 0, the edge 2 is right of the cell 4.
const draft: BoardEdges = {
  rows: 2,
  cols: 3,
  edges: [
    { r: 0, c: 0, down: false },
    { r: 0, c: 0, down: true },
    { r: 1, c: 1, down: false },
  ],
  thick: [true, false, false],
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

describe('lineRects', () => {
  it('merges the segments that touch on one line into one run with square caps', () => {
    const rects = lineRects(
      [
        [20, 10, 30, 10],
        [10, 10, 20, 10],
        [40, 10, 50, 10],
      ],
      2,
      1,
    )
    expect(rects).toEqual([
      { left: 9, top: 9, width: 22, height: 2 },
      { left: 39, top: 9, width: 12, height: 2 },
    ])
  })

  it('stops a run down at a run across, so no pixel draws twice', () => {
    const rects = lineRects(
      [
        [10, 0, 10, 20],
        [0, 10, 20, 10],
      ],
      2,
      1,
    )
    expect(rects).toEqual([
      { left: -1, top: 9, width: 22, height: 2 },
      { left: 9, top: -1, width: 2, height: 10 },
      { left: 9, top: 11, width: 2, height: 10 },
    ])
  })

  it('runs through the crossings when the lines may overlap, so no two rectangles abut', () => {
    const rects = lineRects(
      [
        [10, 0, 10, 20],
        [0, 10, 20, 10],
      ],
      2,
      1,
      true,
    )
    expect(rects).toEqual([
      { left: -1, top: 9, width: 22, height: 2 },
      { left: 9, top: -1, width: 2, height: 22 },
    ])
  })

  it('gives equal lines at uneven positions the same whole number of pixels', () => {
    const rects = lineRects(
      [0, 1, 2, 3].map((i) => [i * 10.3, 0, i * 10.3, 5] as const),
      1,
      2.625,
    )
    for (const { left, width } of rects) {
      expect(left * 2.625).toBeCloseTo(Math.round(left * 2.625))
      expect(width * 2.625).toBeCloseTo(3)
    }
  })
})

describe('insideFrame', () => {
  it('trims a line at the frame and drops one that lies on it', () => {
    const rects = [
      { left: 1, top: 10, width: 98, height: 2 },
      { left: 0, top: 0, width: 1, height: 1 },
    ]
    expect(insideFrame(rects, 100, 100, 2, 1)).toEqual([{ left: 2, top: 10, width: 96, height: 2 }])
  })
})

describe('lineWidths', () => {
  const widths = { wall: 2, line: 1 }

  it('keeps the widths from a cell of 30 points', () => {
    expect(lineWidths(30, widths, 2.625)).toEqual(widths)
    expect(lineWidths(62, widths, 2.625)).toEqual(widths)
  })

  it('scales the widths with a smaller cell, on whole pixels', () => {
    // 27 / 30 of 2 points and of 1 point are 4.7 and 2.4 pixels.
    expect(lineWidths(27, widths, 2.625)).toEqual({ wall: 5 / 2.625, line: 2 / 2.625 })
  })

  it('stops at a factor of 0.6, with a thin line at least 2 pixels narrower than a wall', () => {
    expect(lineWidths(15, widths, 2.625)).toEqual({ wall: 3 / 2.625, line: 1 / 2.625 })
    expect(lineWidths(5, widths, 2.625)).toEqual({ wall: 3 / 2.625, line: 1 / 2.625 })
    expect(lineWidths(15, widths, 3)).toEqual({ wall: 4 / 3, line: 2 / 3 })
  })

  it('keeps a thin line of at least 1 pixel', () => {
    expect(lineWidths(15, widths, 1)).toEqual({ wall: 1, line: 1 })
  })
})

describe('isOpaque', () => {
  it('is true for a #rrggbb colour only', () => {
    const { frame } = cobalt.components.grid
    expect(isOpaque(frame)).toBe(true)
    expect(isOpaque(cobalt.components.finishCard.boxLine)).toBe(false)
    expect(isOpaque(`${frame}80`)).toBe(false)
  })
})
