import { BOARD_PAN_SLACK_PT } from '@/gameKit/constants/boardCamera.constants'
import {
  cellAtPoint,
  cellsTooSmall,
  clampCamera,
  comfortScale,
  FIT_CAMERA,
  focusRegionCamera,
  hiddenEdges,
  isCellCovered,
  isPointOnMinimap,
  isZoomEnabled,
  maxScale,
  minimapSize,
  panToShowCells,
  showCellsCamera,
  flingIntoLimit,
  stretchPan,
  unstretchPan,
  hintCellsCamera,
  viewportRectInBoard,
  zoomAroundPoint,
  type BoardGeometry,
  type Camera,
} from './boardCamera.utils'

const BOARD_20: BoardGeometry = {
  viewportWidth: 358,
  viewportHeight: 358,
  boardWidth: 344,
  boardHeight: 344,
  rows: 20,
  cols: 20,
  cellSize: 17,
  outer: 2,
}

describe('isZoomEnabled', () => {
  it('enables zoom only when fit cell is strictly between 0 and 32 pt', () => {
    expect(isZoomEnabled(0)).toBe(false)
    expect(isZoomEnabled(-5)).toBe(false)
    expect(isZoomEnabled(17)).toBe(true)
    expect(isZoomEnabled(31.9)).toBe(true)
    expect(isZoomEnabled(32)).toBe(false)
    expect(isZoomEnabled(38)).toBe(false)
  })
})

describe('maxScale and comfortScale', () => {
  it('computes maxScale as 56 / fitCell capped at 8', () => {
    expect(maxScale(0)).toBe(1)
    expect(maxScale(18)).toBeCloseTo(56 / 18)
    expect(maxScale(14)).toBeCloseTo(4)
    expect(maxScale(10)).toBeCloseTo(5.6)
    // A 50 x 50 grid has cells of about 7 pt.
    expect(maxScale(7)).toBe(8)
    expect(maxScale(5)).toBe(8)
    expect(maxScale(30)).toBeCloseTo(56 / 30)
    expect(maxScale(60)).toBe(1)
  })

  it('computes comfortScale as 44 / fitCell clamped to [1, maxScale]', () => {
    expect(comfortScale(0)).toBe(1)
    expect(comfortScale(18)).toBeCloseTo(44 / 18)
    expect(comfortScale(10)).toBeCloseTo(4.4)
    expect(comfortScale(30)).toBeCloseTo(44 / 30)
    expect(comfortScale(50)).toBe(1)
  })
})

describe('clampCamera', () => {
  it('centres the board on axes where the scaled board is smaller than the viewport', () => {
    const geom: BoardGeometry = { ...BOARD_20, viewportWidth: 400, viewportHeight: 500 }
    expect(clampCamera({ scale: 1, tx: 50, ty: -40 }, geom)).toEqual({ scale: 1, tx: 0, ty: 0 })
  })

  it('clamps scale between 1 and maxScale', () => {
    expect(clampCamera({ scale: 0.5, tx: 10, ty: 10 }, BOARD_20)).toEqual(FIT_CAMERA)
    const max = maxScale(BOARD_20.cellSize)
    expect(clampCamera({ scale: 10, tx: 0, ty: 0 }, BOARD_20).scale).toBeCloseTo(max)
  })

  it('pans a larger board only a little past its frame', () => {
    const scale = 2
    const scaled = BOARD_20.boardWidth * scale
    const maxTx = (scaled - BOARD_20.viewportWidth) / 2 + BOARD_PAN_SLACK_PT
    expect(clampCamera({ scale, tx: maxTx + 100, ty: -(maxTx + 50) }, BOARD_20)).toEqual({
      scale,
      tx: maxTx,
      ty: -maxTx,
    })
  })
})

describe('a covered bottom', () => {
  const covered: BoardGeometry = { ...BOARD_20, bottomInset: 150 }

  it('lets the last row come out from under the cover', () => {
    const lowest = clampCamera({ scale: 2, tx: 0, ty: -1000 }, covered)
    expect(isCellCovered(FIT_CAMERA, 399, covered)).toBe(true)
    expect(isCellCovered(lowest, 399, covered)).toBe(false)
    expect(hiddenEdges(lowest, covered).bottom).toBe(-BOARD_PAN_SLACK_PT)
  })

  it('moves a board that fits above the cover up, without pan', () => {
    const small: BoardGeometry = { ...covered, boardWidth: 200, boardHeight: 200 }
    expect(clampCamera(FIT_CAMERA, small)).toEqual({ scale: 1, tx: 0, ty: -71 })
    expect(clampCamera(FIT_CAMERA, { ...small, bottomInset: 0 })).toEqual(FIT_CAMERA)
  })

  it('focuses an area in the part that is not covered', () => {
    const next = focusRegionCamera([399], covered)
    expect(isCellCovered(next, 399, covered)).toBe(false)
  })
})

describe('zoomAroundPoint', () => {
  it('keeps the focal board point stationary when zooming in', () => {
    const start: Camera = FIT_CAMERA
    const focalX = 100
    const focalY = 80
    const next = zoomAroundPoint(start, 2, focalX, focalY, BOARD_20)
    const px = focalX - BOARD_20.viewportWidth / 2
    const py = focalY - BOARD_20.viewportHeight / 2
    const bxBefore = (px - start.tx) / start.scale
    const byBefore = (py - start.ty) / start.scale
    const bxAfter = (px - next.tx) / next.scale
    const byAfter = (py - next.ty) / next.scale
    expect(bxAfter).toBeCloseTo(bxBefore)
    expect(byAfter).toBeCloseTo(byBefore)
  })

  it('clamps when zooming near a corner so no empty edge shows', () => {
    const next = zoomAroundPoint(FIT_CAMERA, 2, 0, 0, BOARD_20)
    const maxTx = (BOARD_20.boardWidth * 2 - BOARD_20.viewportWidth) / 2 + BOARD_PAN_SLACK_PT
    expect(next.tx).toBeLessThanOrEqual(maxTx)
    expect(next.ty).toBeLessThanOrEqual(maxTx)
  })

  it('returns FIT_CAMERA when target scale is 1', () => {
    expect(zoomAroundPoint({ scale: 2, tx: 50, ty: -30 }, 1, 100, 100, BOARD_20)).toEqual(FIT_CAMERA)
  })
})

describe('panToShowCells', () => {
  it('does not move when the cell is already inside the inset viewport', () => {
    const cam: Camera = { scale: 2, tx: 0, ty: 0 }
    // Cell (9, 9) is right at the centre of the 20x20 board.
    expect(panToShowCells(cam, [9 * 20 + 9], BOARD_20)).toEqual(cam)
  })

  it('pans minimally without changing scale when the cell is outside the inset viewport', () => {
    const cam: Camera = { scale: 2, tx: 0, ty: 0 }
    const next = panToShowCells(cam, [0], BOARD_20)
    expect(next.scale).toBe(cam.scale)
    expect(next.tx).toBeGreaterThan(0)
    expect(next.ty).toBeGreaterThan(0)
    const view = viewportRectInBoard(next, BOARD_20)
    expect(view.left).toBeLessThanOrEqual(BOARD_20.outer)
    expect(view.top).toBeLessThanOrEqual(BOARD_20.outer)
  })

  it('returns the same camera when cells list is empty', () => {
    const cam: Camera = { scale: 2, tx: 10, ty: -10 }
    expect(panToShowCells(cam, [], BOARD_20)).toEqual(cam)
  })
})

describe('showCellsCamera', () => {
  it('keeps scale when cells fit inside the current viewport', () => {
    const cam: Camera = { scale: 2, tx: -100, ty: -100 }
    const next = showCellsCamera(cam, [0, 1, 20], BOARD_20)
    expect(next.scale).toBe(2)
    const view = viewportRectInBoard(next, BOARD_20)
    expect(view.left).toBeLessThanOrEqual(BOARD_20.outer)
    expect(view.top).toBeLessThanOrEqual(BOARD_20.outer)
  })

  it('zooms out just enough when highlighted cells are wider than the current viewport', () => {
    const cam: Camera = { scale: 3, tx: 0, ty: 0 }
    const next = showCellsCamera(cam, [0, 19], BOARD_20)
    expect(next.scale).toBeLessThan(cam.scale)
    const view = viewportRectInBoard(next, BOARD_20)
    expect(view.left).toBeLessThanOrEqual(BOARD_20.outer + 1)
    expect(view.right).toBeGreaterThanOrEqual(BOARD_20.outer + 20 * BOARD_20.cellSize - 1)
  })
})

describe('focusRegionCamera', () => {
  it('fits the bounding box of a region plus one cell margin, clamped to maxScale', () => {
    // Small 2x2 region in top-left corner: cells 0, 1, 20, 21.
    const next = focusRegionCamera([0, 1, 20, 21], BOARD_20)
    expect(next.scale).toBeCloseTo(maxScale(BOARD_20.cellSize))
    expect(next.tx).toBeGreaterThan(0)
    expect(next.ty).toBeGreaterThan(0)
  })

  it('zooms less for a wide region so the whole region plus margin fits', () => {
    const next = focusRegionCamera([207, 208, 209, 210, 211, 212], BOARD_20)
    const expectedBoxW = (6 + 2) * BOARD_20.cellSize
    expect(next.scale).toBeCloseTo(BOARD_20.viewportWidth / expectedBoxW, 1)
  })

  it('never zooms out below the comfort scale, so a tap on a tiny cell lands on cells that are big enough', () => {
    expect(focusRegionCamera([0, 10], BOARD_20).scale).toBeCloseTo(comfortScale(BOARD_20.cellSize))
    expect(focusRegionCamera([210], BOARD_20).scale).toBeCloseTo(maxScale(BOARD_20.cellSize))
  })

  it('returns FIT_CAMERA when cells list is empty', () => {
    expect(focusRegionCamera([], BOARD_20)).toEqual(FIT_CAMERA)
  })
})

describe('cellsTooSmall', () => {
  it('is true while a cell on the screen is under 32 pt', () => {
    expect(cellsTooSmall(17, 1)).toBe(true)
    expect(cellsTooSmall(17, 1.8)).toBe(true)
    expect(cellsTooSmall(17, 2)).toBe(false)
    expect(cellsTooSmall(17, comfortScale(17))).toBe(false)
  })
})

describe('cellAtPoint', () => {
  it('maps a viewport point to the cell at fit', () => {
    expect(cellAtPoint(FIT_CAMERA, BOARD_20, 179, 179)).toBe(10 * 20 + 10)
    expect(cellAtPoint(FIT_CAMERA, BOARD_20, 7 + 2 + 1, 7 + 2 + 1)).toBe(0)
  })

  it('returns null on the frame and outside the board', () => {
    expect(cellAtPoint(FIT_CAMERA, BOARD_20, 1, 179)).toBeNull()
    expect(cellAtPoint(FIT_CAMERA, BOARD_20, 179, 357)).toBeNull()
    expect(cellAtPoint(FIT_CAMERA, { ...BOARD_20, cellSize: 0 }, 179, 179)).toBeNull()
  })

  it('follows the camera when the board is zoomed and panned', () => {
    const zoomed = zoomAroundPoint(FIT_CAMERA, 2, 179, 179, BOARD_20)
    expect(cellAtPoint(zoomed, BOARD_20, 179, 179)).toBe(10 * 20 + 10)
    const panned = clampCamera({ scale: 2, tx: 100, ty: 0 }, BOARD_20)
    const cell = cellAtPoint(panned, BOARD_20, 179, 179)!
    expect(cell % 20).toBeLessThan(10)
  })
})

describe('minimap helpers', () => {
  it('computes minimapSize preserving aspect ratio within 64 pt', () => {
    expect(minimapSize(344, 344)).toEqual({ width: 64, height: 64 })
    expect(minimapSize(400, 200)).toEqual({ width: 64, height: 32 })
    expect(minimapSize(200, 400)).toEqual({ width: 32, height: 64 })
    expect(minimapSize(0, 100)).toEqual({ width: 0, height: 0 })
  })

  it('computes viewportRectInBoard clamped to the board bounds', () => {
    const rect = viewportRectInBoard(FIT_CAMERA, BOARD_20)
    expect(rect.left).toBe(0)
    expect(rect.top).toBe(0)
    expect(rect.right).toBe(BOARD_20.boardWidth)
    expect(rect.bottom).toBe(BOARD_20.boardHeight)
  })
})

describe('hintCellsCamera', () => {
  const fit: Camera = { scale: 1, tx: 0, ty: 0 }
  const cell = BOARD_20.cellSize

  it('zooms from fit until the hinted cell reaches the tap size, and shows it', () => {
    const next = hintCellsCamera(fit, [0], BOARD_20)
    expect(next.scale * cell).toBeCloseTo(32)
    const view = viewportRectInBoard(next, BOARD_20)
    expect(view.left).toBeLessThanOrEqual(BOARD_20.outer)
    expect(view.top).toBeLessThanOrEqual(BOARD_20.outer)
  })

  it('does not zoom for cells that are spread over the board, or zoom out a closer camera', () => {
    expect(hintCellsCamera(fit, [0, 399], BOARD_20).scale).toBe(1)
    expect(hintCellsCamera({ scale: 3, tx: 0, ty: 0 }, [0], BOARD_20).scale).toBe(3)
  })
})

describe('the edges of a pan', () => {
  it('follows a drag past a limit a little, never past the maximum, and finds the finger again', () => {
    expect(stretchPan(110, 0, 100)).toBeGreaterThan(102)
    expect(stretchPan(110, 0, 100)).toBeLessThan(104)
    expect(stretchPan(5000, 0, 100)).toBeLessThan(124)
    expect(stretchPan(-5000, 0, 100)).toBeGreaterThan(-24)
    expect(unstretchPan(stretchPan(150, 0, 100), 0, 100)).toBeCloseTo(150)
  })

  it('ends a fling with a spring only when it would pass a limit, and cuts its speed there', () => {
    expect(flingIntoLimit(50, 40, 0, 100)).toBeNull()
    const stop = flingIntoLimit(95, 4000, 0, 100)!
    expect(stop.limit).toBe(100)
    expect(stop.velocity).toBeLessThan(500)
    expect(flingIntoLimit(5, -4000, 0, 100)!.limit).toBe(0)
  })
})

describe('isPointOnMinimap', () => {
  it('knows a point on or near the minimap in the bottom-right corner', () => {
    expect(isPointOnMinimap(340, 340, BOARD_20)).toBe(true)
    expect(isPointOnMinimap(10, 340, BOARD_20)).toBe(false)
    expect(isPointOnMinimap(340, 100, BOARD_20)).toBe(false)
  })
})

it('brings a hinted cell to the centre, also when it is in view already', () => {
  // Cell 210 is one right of and one below the middle of the board.
  const next = hintCellsCamera({ scale: 3, tx: 0, ty: 0 }, [210], BOARD_20)
  const view = viewportRectInBoard(next, BOARD_20)
  expect((view.left + view.right) / 2).toBeCloseTo(BOARD_20.outer + 10.5 * BOARD_20.cellSize)
  expect((view.top + view.bottom) / 2).toBeCloseTo(BOARD_20.outer + 10.5 * BOARD_20.cellSize)
})
