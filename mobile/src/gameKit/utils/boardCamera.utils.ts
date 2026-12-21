import {
  AUTO_PAN_MARGIN_CELLS,
  FOCUS_REGION_MARGIN_CELLS,
  MINIMAP_SIZE_PT,
  ZOOM_COMFORT_CELL_PT,
  ZOOM_ENABLE_CELL_PT,
  ZOOM_MAX_CELL_PT,
  ZOOM_MAX_SCALE_CAP,
} from '@/gameKit/constants/boardCamera.constants'

/** Camera transform centred on the board: scale 1 is fit; tx and ty shift the board in viewport points. */
export type Camera = {
  scale: number
  tx: number
  ty: number
}

/** Measured geometry of the viewport and the unscaled board, all in points. */
export type BoardGeometry = {
  viewportWidth: number
  viewportHeight: number
  boardWidth: number
  boardHeight: number
  rows: number
  cols: number
  cellSize: number
  /** Outer grid frame width in points on each side of the board. */
  outer: number
}

export type BoardRect = {
  left: number
  top: number
  right: number
  bottom: number
}

export type MinimapCorner = 'bottomRight' | 'bottomLeft'

export const FIT_CAMERA: Camera = { scale: 1, tx: 0, ty: 0 }

export function clampNumber(value: number, min: number, max: number): number {
  'worklet'
  return Math.min(Math.max(value, min), max)
}

/** Zoom turns on only when the measured fit cell is strictly between 0 and 32 pt. */
export function isZoomEnabled(fitCell: number): boolean {
  'worklet'
  return fitCell > 0 && fitCell < ZOOM_ENABLE_CELL_PT
}

/** True while a cell on the screen is under the zoom threshold. A tap cannot name its cell then, so it focuses the area. */
export function cellsTooSmall(fitCell: number, scale: number): boolean {
  'worklet'
  return fitCell * scale < ZOOM_ENABLE_CELL_PT
}

/** Scale where one cell reaches 56 pt, capped at 4x. Returns 1 when fitCell is not positive. */
export function maxScale(fitCell: number): number {
  'worklet'
  if (fitCell <= 0) return 1
  return clampNumber(ZOOM_MAX_CELL_PT / fitCell, 1, ZOOM_MAX_SCALE_CAP)
}

/** Scale where one cell reaches 44 pt, clamped to [1, maxScale]. */
export function comfortScale(fitCell: number): number {
  'worklet'
  if (fitCell <= 0) return 1
  return clampNumber(ZOOM_COMFORT_CELL_PT / fitCell, 1, maxScale(fitCell))
}

/**
 * Clamps scale to [1, maxScale] and pan offsets so the board covers the viewport on any axis where it is larger,
 * and centres the board on any axis where it is smaller.
 */
export function clampCamera(camera: Camera, geometry: BoardGeometry): Camera {
  'worklet'
  const limit = maxScale(geometry.cellSize)
  const scale = clampNumber(camera.scale, 1, limit)
  const scaledWidth = geometry.boardWidth * scale
  const scaledHeight = geometry.boardHeight * scale
  const maxTx = scaledWidth > geometry.viewportWidth ? (scaledWidth - geometry.viewportWidth) / 2 : 0
  const maxTy = scaledHeight > geometry.viewportHeight ? (scaledHeight - geometry.viewportHeight) / 2 : 0
  return {
    scale,
    tx: maxTx === 0 ? 0 : clampNumber(camera.tx, -maxTx, maxTx),
    ty: maxTy === 0 ? 0 : clampNumber(camera.ty, -maxTy, maxTy),
  }
}

/** Returns the camera after scaling to targetScale around viewport point (focalX, focalY). */
export function zoomAroundPoint(
  camera: Camera,
  targetScale: number,
  focalX: number,
  focalY: number,
  geometry: BoardGeometry,
): Camera {
  'worklet'
  const limit = maxScale(geometry.cellSize)
  const scale = clampNumber(targetScale, 1, limit)
  if (scale <= 1) return FIT_CAMERA
  const px = focalX - geometry.viewportWidth / 2
  const py = focalY - geometry.viewportHeight / 2
  const ratio = scale / camera.scale
  const tx = px - (px - camera.tx) * ratio
  const ty = py - (py - camera.ty) * ratio
  return clampCamera({ scale, tx, ty }, geometry)
}

/** The cell under viewport point (x, y), or null on the frame or outside the board. */
export function cellAtPoint(camera: Camera, geometry: BoardGeometry, x: number, y: number): number | null {
  'worklet'
  if (geometry.cellSize <= 0 || camera.scale <= 0) return null
  const boardX = geometry.boardWidth / 2 + (x - geometry.viewportWidth / 2 - camera.tx) / camera.scale
  const boardY = geometry.boardHeight / 2 + (y - geometry.viewportHeight / 2 - camera.ty) / camera.scale
  const col = Math.floor((boardX - geometry.outer) / geometry.cellSize)
  const row = Math.floor((boardY - geometry.outer) / geometry.cellSize)
  if (col < 0 || col >= geometry.cols || row < 0 || row >= geometry.rows) return null
  return row * geometry.cols + col
}

/** Visible viewport bounds in board coordinates, clamped to the board outline. */
export function viewportRectInBoard(camera: Camera, geometry: BoardGeometry): BoardRect {
  'worklet'
  const halfW = geometry.viewportWidth / 2
  const halfH = geometry.viewportHeight / 2
  const left = geometry.boardWidth / 2 + (-halfW - camera.tx) / camera.scale
  const right = geometry.boardWidth / 2 + (halfW - camera.tx) / camera.scale
  const top = geometry.boardHeight / 2 + (-halfH - camera.ty) / camera.scale
  const bottom = geometry.boardHeight / 2 + (halfH - camera.ty) / camera.scale
  return {
    left: clampNumber(left, 0, geometry.boardWidth),
    top: clampNumber(top, 0, geometry.boardHeight),
    right: clampNumber(right, 0, geometry.boardWidth),
    bottom: clampNumber(bottom, 0, geometry.boardHeight),
  }
}

/** Bounding box in board coordinates for a non-empty list of cell indices. */
export function cellsBoundingBox(cells: readonly number[], geometry: BoardGeometry): BoardRect | null {
  'worklet'
  if (cells.length === 0 || geometry.cols <= 0 || geometry.cellSize <= 0) return null
  let minRow = Infinity
  let maxRow = -Infinity
  let minCol = Infinity
  let maxCol = -Infinity
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]!
    const row = Math.floor(cell / geometry.cols)
    const col = cell % geometry.cols
    if (row < minRow) minRow = row
    if (row > maxRow) maxRow = row
    if (col < minCol) minCol = col
    if (col > maxCol) maxCol = col
  }
  return {
    left: geometry.outer + minCol * geometry.cellSize,
    top: geometry.outer + minRow * geometry.cellSize,
    right: geometry.outer + (maxCol + 1) * geometry.cellSize,
    bottom: geometry.outer + (maxRow + 1) * geometry.cellSize,
  }
}

/** Minimum camera pan to bring cells inside the viewport inset by marginCells, without changing scale. */
export function panToShowCells(
  camera: Camera,
  cells: readonly number[],
  geometry: BoardGeometry,
  marginCells = AUTO_PAN_MARGIN_CELLS,
): Camera {
  'worklet'
  const box = cellsBoundingBox(cells, geometry)
  if (box === null) return camera
  const view = viewportRectInBoard(camera, geometry)
  const rawMargin = marginCells * geometry.cellSize
  const viewW = view.right - view.left
  const viewH = view.bottom - view.top
  const marginX = rawMargin * 2 < viewW ? rawMargin : 0
  const marginY = rawMargin * 2 < viewH ? rawMargin : 0
  const boxW = box.right - box.left
  const boxH = box.bottom - box.top
  let shiftBoardX = 0
  if (boxW > viewW - 2 * marginX) {
    shiftBoardX = (box.left + box.right) / 2 - (view.left + view.right) / 2
  } else if (box.left < view.left + marginX) {
    shiftBoardX = box.left - (view.left + marginX)
  } else if (box.right > view.right - marginX) {
    shiftBoardX = box.right - (view.right - marginX)
  }
  let shiftBoardY = 0
  if (boxH > viewH - 2 * marginY) {
    shiftBoardY = (box.top + box.bottom) / 2 - (view.top + view.bottom) / 2
  } else if (box.top < view.top + marginY) {
    shiftBoardY = box.top - (view.top + marginY)
  } else if (box.bottom > view.bottom - marginY) {
    shiftBoardY = box.bottom - (view.bottom - marginY)
  }
  if (shiftBoardX === 0 && shiftBoardY === 0) return camera
  return clampCamera(
    {
      scale: camera.scale,
      tx: camera.tx - shiftBoardX * camera.scale,
      ty: camera.ty - shiftBoardY * camera.scale,
    },
    geometry,
  )
}

/** Moves the camera to show highlighted cells. Keeps scale when they fit; otherwise zooms out to fit them. */
export function showCellsCamera(
  camera: Camera,
  cells: readonly number[],
  geometry: BoardGeometry,
  marginCells = FOCUS_REGION_MARGIN_CELLS,
): Camera {
  'worklet'
  const box = cellsBoundingBox(cells, geometry)
  if (box === null) return camera
  const view = viewportRectInBoard(camera, geometry)
  const boxW = box.right - box.left
  const boxH = box.bottom - box.top
  const viewW = view.right - view.left
  const viewH = view.bottom - view.top
  if (boxW <= viewW && boxH <= viewH) {
    return panToShowCells(camera, cells, geometry, 0)
  }
  const margin = marginCells * geometry.cellSize
  const fitW = Math.min(geometry.boardWidth, boxW + 2 * margin)
  const fitH = Math.min(geometry.boardHeight, boxH + 2 * margin)
  const scale = clampNumber(
    Math.min(geometry.viewportWidth / fitW, geometry.viewportHeight / fitH),
    1,
    maxScale(geometry.cellSize),
  )
  const cx = (box.left + box.right) / 2
  const cy = (box.top + box.bottom) / 2
  return clampCamera(
    {
      scale,
      tx: -(cx - geometry.boardWidth / 2) * scale,
      ty: -(cy - geometry.boardHeight / 2) * scale,
    },
    geometry,
  )
}

/** Fits the bounding box of a region plus one cell margin. The scale stays between the comfort scale and maxScale. */
export function focusRegionCamera(
  cells: readonly number[],
  geometry: BoardGeometry,
  marginCells = FOCUS_REGION_MARGIN_CELLS,
): Camera {
  'worklet'
  const box = cellsBoundingBox(cells, geometry)
  if (box === null) return FIT_CAMERA
  const margin = marginCells * geometry.cellSize
  const paddedLeft = Math.max(0, box.left - margin)
  const paddedTop = Math.max(0, box.top - margin)
  const paddedRight = Math.min(geometry.boardWidth, box.right + margin)
  const paddedBottom = Math.min(geometry.boardHeight, box.bottom + margin)
  const boxW = paddedRight - paddedLeft
  const boxH = paddedBottom - paddedTop
  const scale = clampNumber(
    Math.min(geometry.viewportWidth / boxW, geometry.viewportHeight / boxH),
    comfortScale(geometry.cellSize),
    maxScale(geometry.cellSize),
  )
  const cx = (paddedLeft + paddedRight) / 2
  const cy = (paddedTop + paddedBottom) / 2
  return clampCamera(
    {
      scale,
      tx: -(cx - geometry.boardWidth / 2) * scale,
      ty: -(cy - geometry.boardHeight / 2) * scale,
    },
    geometry,
  )
}

/** Aspect-preserving minimap size whose longest side equals maxSide points. */
export function minimapSize(boardWidth: number, boardHeight: number, maxSide = MINIMAP_SIZE_PT) {
  'worklet'
  if (boardWidth <= 0 || boardHeight <= 0 || maxSide <= 0) return { width: 0, height: 0 }
  const ratio = boardWidth / boardHeight
  if (ratio >= 1) return { width: maxSide, height: Math.round(maxSide / ratio) }
  return { width: Math.round(maxSide * ratio), height: maxSide }
}

/** Returns the camera after centring the viewport on board point (boardX, boardY). */
export function panToMinimapPoint(camera: Camera, boardX: number, boardY: number, geometry: BoardGeometry): Camera {
  'worklet'
  return clampCamera(
    {
      scale: camera.scale,
      tx: -(boardX - geometry.boardWidth / 2) * camera.scale,
      ty: -(boardY - geometry.boardHeight / 2) * camera.scale,
    },
    geometry,
  )
}

/** True when viewport point (x, y) lies inside the corner region of size (boxW, boxH). */
export function isPointInCorner(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  corner: MinimapCorner,
  boxW: number,
  boxH: number,
): boolean {
  'worklet'
  if (y < viewportHeight - boxH) return false
  return corner === 'bottomRight' ? x >= viewportWidth - boxW : x <= boxW
}

/** Places the minimap in the bottom-right corner, or bottom-left when the selected cell lies under it. */
export function minimapCorner(selectedCell: number | null, camera: Camera, geometry: BoardGeometry): MinimapCorner {
  'worklet'
  if (selectedCell === null || geometry.cols <= 0 || geometry.cellSize <= 0) return 'bottomRight'
  const row = Math.floor(selectedCell / geometry.cols)
  const col = selectedCell % geometry.cols
  const bx = geometry.outer + (col + 0.5) * geometry.cellSize
  const by = geometry.outer + (row + 0.5) * geometry.cellSize
  const sx = geometry.viewportWidth / 2 + (bx - geometry.boardWidth / 2) * camera.scale + camera.tx
  const sy = geometry.viewportHeight / 2 + (by - geometry.boardHeight / 2) * camera.scale + camera.ty
  const map = minimapSize(geometry.boardWidth, geometry.boardHeight)
  // Add a small padding around the minimap footprint when checking overlap.
  const pad = 16
  return isPointInCorner(
    sx,
    sy,
    geometry.viewportWidth,
    geometry.viewportHeight,
    'bottomRight',
    map.width + pad,
    map.height + pad,
  )
    ? 'bottomLeft'
    : 'bottomRight'
}
