import { ringGroups } from '@/home/utils/boardPreview.utils'
import { cobalt } from '@/theme/themes/cobalt'
import { drawBoard, makePaints, makeScene, type BoardFrame } from './drawBoard'

// 4 x 4 in four rows of one area each, with alternating tints.
const layout = { rows: 4, cols: 4, regionOf: Array.from({ length: 16 }, (_, cell) => cell >> 2), regions: [] }
const scene = makeScene(4, 4, 14, ringGroups(layout, [0, 1, 2, 3]))

const frame = (over: Partial<BoardFrame>): BoardFrame => ({
  cell: 20,
  size: { rows: 4, cols: 4, fromRows: 4, fromCols: 4 },
  age: 80,
  wave: 10_000,
  areas: 1,
  scene,
  previous: null,
  calm: false,
  ...over,
})

function draw(over: Partial<BoardFrame>) {
  const paints = makePaints(cobalt)
  const tintAlphas: number[] = []
  paints.tints.forEach((paint) => {
    paint.setAlphaf = (alpha: number) => void tintAlphas.push(alpha)
  })
  const canvas = {
    save: jest.fn(),
    restore: jest.fn(),
    translate: jest.fn(),
    scale: jest.fn(),
    clipRect: jest.fn(),
    drawRect: jest.fn(),
    drawPath: jest.fn(),
    drawLine: jest.fn(),
  }
  drawBoard(canvas as never, frame(over), paints, 300)
  const walls = canvas.drawPath.mock.calls.filter(([, paint]) => paint === paints.wall)
  const tints = canvas.drawPath.mock.calls.filter(([, paint]) => paint !== paints.wall)
  return { canvas, paints, tintAlphas, walls, tints }
}

it('draws the board in the middle of its box', () => {
  expect(draw({}).canvas.translate).toHaveBeenCalledWith(110, 110)
})

it('shows every tint and whole walls when the wave is over', () => {
  const { tintAlphas, walls, canvas } = draw({})
  expect(tintAlphas.every((alpha) => alpha === 1)).toBe(true)
  // Only the rings with a wall below a cell draw lines.
  expect(walls.length).toBeGreaterThan(0)
  expect(canvas.drawLine).not.toHaveBeenCalled()
})

it('shows the middle before the edge during the wave, with lines on their way', () => {
  const { tintAlphas, canvas } = draw({ wave: 180 })
  expect(Math.max(...tintAlphas)).toBeGreaterThan(Math.min(...tintAlphas))
  expect(canvas.drawLine).toHaveBeenCalled()
})

it('cross-fades everything at once with Reduce Motion', () => {
  const { tintAlphas, canvas } = draw({ calm: true, wave: 100 })
  expect(new Set(tintAlphas)).toEqual(new Set([0.5]))
  expect(canvas.drawLine).not.toHaveBeenCalled()
})

it('draws no areas after they faded out, and keeps the cells and the frame', () => {
  const { tints, walls, canvas } = draw({ areas: 0 })
  expect([...tints, ...walls]).toHaveLength(0)
  expect(canvas.drawRect).toHaveBeenCalled()
})

it('fades in only the new cells, over the colour of the sheet', () => {
  const { canvas, paints } = draw({ age: 0, areas: 0, size: { rows: 4, cols: 4, fromRows: 4, fromCols: 3 } })
  const covers = canvas.drawRect.mock.calls.filter(([, paint]) => paint === paints.sheet).map(([rect]) => rect)
  expect(covers).toEqual([
    { x: 60, y: 0, width: 20, height: 80 },
    { x: 0, y: 80, width: 60, height: 0 },
  ])
})

it('draws the same number of thin lines for a board, and no view for a cell', () => {
  const { canvas, paints } = draw({})
  expect(canvas.drawRect.mock.calls.filter(([, paint]) => paint === paints.line)).toHaveLength(6)
})
