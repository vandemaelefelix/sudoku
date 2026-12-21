import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import type { Lattice } from '@/scanner/tectonic/types'
import { PAPER_CELL_PX, PAPER_MIN_CELL_PX, paperImage } from './paper'

// A lattice of rows x cols cells of 10 px, from (5, 5).
function lattice(rows: number, cols: number): Lattice {
  const V = new Float64Array((rows + 1) * (cols + 1) * 2)
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      V[(r * (cols + 1) + c) * 2] = 5 + c * 10
      V[(r * (cols + 1) + c) * 2 + 1] = 5 + r * 10
    }
  }
  return { rows, cols, V, cells: [], stats: {} as Lattice['stats'] }
}

const flat: Img = { data: new Uint8Array(100 * 100 * 3), width: 100, height: 100, channels: 3 }

// The fake warp fills every pixel with its channel values, so the test sees the RGBA conversion.
function fakeCv(channels: 1 | 3 | 4 = 3) {
  const warpPerspective = jest.fn((_img: Img, _m: number[], width: number, height: number): Img => {
    const data = new Uint8Array(width * height * channels).fill(7)
    return { data, width, height, channels }
  })
  return { cv: { warpPerspective } as unknown as Cv, warpPerspective }
}

describe('paperImage', () => {
  it('warps the grid to equal cells and returns RGBA with full alpha', () => {
    const { cv, warpPerspective } = fakeCv()
    const paper = paperImage(cv, flat, lattice(2, 3))!
    expect(paper).toMatchObject({ width: 3 * PAPER_CELL_PX, height: 2 * PAPER_CELL_PX, cellPx: PAPER_CELL_PX })
    expect(paper.data).toHaveLength(paper.width * paper.height * 4)
    expect(Array.from(paper.data.slice(0, 4))).toEqual([7, 7, 7, 255])
    // The matrix maps the outer crossings (5, 5) and (35, 25) to the corners of the paper.
    const matrix = warpPerspective.mock.calls[0]![1]
    const map = (x: number, y: number) => {
      const w = matrix[6]! * x + matrix[7]! * y + matrix[8]!
      return [(matrix[0]! * x + matrix[1]! * y + matrix[2]!) / w, (matrix[3]! * x + matrix[4]! * y + matrix[5]!) / w]
    }
    expect(map(5, 5).map(Math.round)).toEqual([0, 0])
    expect(map(35, 25).map(Math.round)).toEqual([paper.width, paper.height])
  })

  it('reads a grey flat image as grey RGB', () => {
    const { cv } = fakeCv(1)
    expect(Array.from(paperImage(cv, flat, lattice(2, 2))!.data.slice(0, 4))).toEqual([7, 7, 7, 255])
  })

  it('makes the cells smaller for a large grid, down to a minimum', () => {
    const { cv } = fakeCv()
    expect(paperImage(cv, flat, lattice(16, 16))!.cellPx).toBe(75)
    expect(paperImage(cv, flat, lattice(120, 2))!.cellPx).toBe(PAPER_MIN_CELL_PX)
  })

  it('gives null when a crossing is not placed', () => {
    const { cv } = fakeCv()
    const broken = lattice(2, 2)
    broken.V[0] = NaN
    expect(paperImage(cv, flat, broken)).toBeNull()
  })
})
