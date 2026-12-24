import {
  AUTO_PAN_MARGIN_CELLS,
  BOARD_PAN_SLACK_PT,
  FOCUS_REGION_MARGIN_CELLS,
  MINIMAP_SIZE_PT,
  ZOOM_COMFORT_CELL_PT,
  ZOOM_ENABLE_CELL_PT,
  ZOOM_MAX_CELL_PT,
  ZOOM_MAX_SCALE_CAP,
  PAN_ELASTIC_FACTOR,
  MINIMAP_REACH_PT,
  PAN_STRETCH_MAX_PT,
  PAN_BOUNCE_MAX_PT,
  PAN_SPRING_RATE,
  PAN_GLIDE_S,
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
  /** Points at the bottom of the viewport that another view covers. */
  bottomInset?: number
}

export type BoardRect = {
  left: number
  top: number
  right: number
  bottom: number
}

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

/** Scale where one cell reaches 56 pt, capped at ZOOM_MAX_SCALE_CAP. Returns 1 when fitCell is not positive. */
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

/** The height of the viewport that nothing covers. */
export function visibleHeight(geometry: BoardGeometry): number {
  'worklet'
  return Math.max(0, geometry.viewportHeight - (geometry.bottomInset ?? 0))
}

/**
 * The pan limits on one axis. size: the scaled board. view: the uncovered part, which starts at the start of the layout.
 * A board that fits stays centred, or moves just far enough to be uncovered. A larger board pans a little past its frame.
 */
function axisRange(size: number, view: number, layout: number) {
  'worklet'
  if (size <= view) {
    const rest = Math.min(0, view - layout / 2 - size / 2)
    return { min: rest, max: rest }
  }
  const slack = Math.min(BOARD_PAN_SLACK_PT, size - view)
  return { min: view - layout / 2 - size / 2 - slack, max: size / 2 - layout / 2 + slack }
}

export function cameraRange(scale: number, geometry: BoardGeometry) {
  'worklet'
  const x = axisRange(geometry.boardWidth * scale, geometry.viewportWidth, geometry.viewportWidth)
  const y = axisRange(geometry.boardHeight * scale, visibleHeight(geometry), geometry.viewportHeight)
  return { minTx: x.min, maxTx: x.max, minTy: y.min, maxTy: y.max }
}

/** Clamps scale to [1, maxScale] and the pan offsets to cameraRange. */
export function clampCamera(camera: Camera, geometry: BoardGeometry): Camera {
  'worklet'
  const scale = clampNumber(camera.scale, 1, maxScale(geometry.cellSize))
  const range = cameraRange(scale, geometry)
  return {
    scale,
    tx: clampNumber(camera.tx, range.minTx, range.maxTx),
    ty: clampNumber(camera.ty, range.minTy, range.maxTy),
  }
}

/** How far the board shows past a limit for a finger that is this far past it. It levels off at the stretch maximum. */
function stretched(over: number): number {
  'worklet'
  return (PAN_STRETCH_MAX_PT * PAN_ELASTIC_FACTOR * over) / (PAN_STRETCH_MAX_PT + PAN_ELASTIC_FACTOR * over)
}

function unstretched(shown: number): number {
  'worklet'
  const near = Math.min(shown, PAN_STRETCH_MAX_PT * 0.99)
  return (near * PAN_STRETCH_MAX_PT) / (PAN_ELASTIC_FACTOR * (PAN_STRETCH_MAX_PT - near))
}

/** A pan offset with resistance past its limits. An axis with no travel does not stretch. */
export function stretchPan(value: number, min: number, max: number): number {
  'worklet'
  if (max <= min) return min
  if (value > max) return max + stretched(value - max)
  if (value < min) return min - stretched(min - value)
  return value
}

/** The inverse of stretchPan, so that a drag that starts past a limit does not jump. */
export function unstretchPan(value: number, min: number, max: number): number {
  'worklet'
  if (value > max) return max + unstretched(value - max)
  if (value < min) return min - unstretched(min - value)
  return value
}

/**
 * The limit that a fling runs into, and the speed to hand to the spring that ends it there. Null when the fling rests
 * before a limit. The speed is cut so that the spring goes at most the bounce maximum past the limit.
 */
export function flingIntoLimit(value: number, velocity: number, min: number, max: number) {
  'worklet'
  const rest = value + velocity * PAN_GLIDE_S
  if (rest >= min && rest <= max) return null
  const limit = velocity > 0 ? max : min
  const most = PAN_SPRING_RATE * (Math.abs(limit - value) + Math.E * PAN_BOUNCE_MAX_PT)
  return { limit, velocity: clampNumber(velocity, -most, most) }
}

/** The points of the board that are out of view past each side. 0 or less: that side of the board is in view. */
export function hiddenEdges(camera: Camera, geometry: BoardGeometry): BoardRect {
  'worklet'
  const halfW = (geometry.boardWidth * camera.scale) / 2
  const halfH = (geometry.boardHeight * camera.scale) / 2
  const centerY = geometry.viewportHeight / 2 + camera.ty
  return {
    left: halfW - geometry.viewportWidth / 2 - camera.tx,
    top: halfH - centerY,
    right: halfW - geometry.viewportWidth / 2 + camera.tx,
    bottom: centerY + halfH - visibleHeight(geometry),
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
  if (scale <= 1) return clampCamera(FIT_CAMERA, geometry)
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
  const bottom = geometry.boardHeight / 2 + (visibleHeight(geometry) - halfH - camera.ty) / camera.scale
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

/** True when the bottom of the cell lies under the covered part of the viewport. */
export function isCellCovered(camera: Camera, cell: number, geometry: BoardGeometry): boolean {
  'worklet'
  const box = cellsBoundingBox([cell], geometry)
  if (box === null || (geometry.bottomInset ?? 0) <= 0) return false
  const bottom = geometry.viewportHeight / 2 + (box.bottom - geometry.boardHeight / 2) * camera.scale + camera.ty
  return bottom > visibleHeight(geometry)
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
    Math.min(geometry.viewportWidth / fitW, visibleHeight(geometry) / fitH),
    1,
    maxScale(geometry.cellSize),
  )
  const cx = (box.left + box.right) / 2
  const cy = (box.top + box.bottom) / 2
  return clampCamera(
    {
      scale,
      tx: -(cx - geometry.boardWidth / 2) * scale,
      ty: -(cy - geometry.boardHeight / 2) * scale - (geometry.bottomInset ?? 0) / 2,
    },
    geometry,
  )
}

/**
 * The camera of a hint: the cells that the hint names come to the centre. It zooms in until a cell reaches the tap size.
 * It stops earlier, or zooms out, when the cells would not fit. It never zooms out for any other reason.
 */
export function hintCellsCamera(camera: Camera, cells: readonly number[], geometry: BoardGeometry): Camera {
  'worklet'
  const box = cellsBoundingBox(cells, geometry)
  if (box === null) return camera
  const margin = FOCUS_REGION_MARGIN_CELLS * geometry.cellSize
  const fit = Math.min(
    geometry.viewportWidth / (box.right - box.left + 2 * margin),
    visibleHeight(geometry) / (box.bottom - box.top + 2 * margin),
  )
  const wanted = Math.max(camera.scale, ZOOM_ENABLE_CELL_PT / geometry.cellSize)
  const scale = clampNumber(Math.min(wanted, fit), 1, maxScale(geometry.cellSize))
  return clampCamera(
    {
      scale,
      tx: -((box.left + box.right) / 2 - geometry.boardWidth / 2) * scale,
      ty: -((box.top + box.bottom) / 2 - geometry.boardHeight / 2) * scale - (geometry.bottomInset ?? 0) / 2,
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
    Math.min(geometry.viewportWidth / boxW, visibleHeight(geometry) / boxH),
    comfortScale(geometry.cellSize),
    maxScale(geometry.cellSize),
  )
  const cx = (paddedLeft + paddedRight) / 2
  const cy = (paddedTop + paddedBottom) / 2
  return clampCamera(
    {
      scale,
      tx: -(cx - geometry.boardWidth / 2) * scale,
      ty: -(cy - geometry.boardHeight / 2) * scale - (geometry.bottomInset ?? 0) / 2,
    },
    geometry,
  )
}

/** Aspect-preserving minimap size whose longest side equals maxSide points. */
export function minimapSize(boardWidth: number, boardHeight: number, given?: number) {
  'worklet'
  // Not a default parameter: the worklet does not capture a constant that only a default uses, and it throws.
  const maxSide = given ?? MINIMAP_SIZE_PT
  if (boardWidth <= 0 || boardHeight <= 0 || maxSide <= 0) return { width: 0, height: 0 }
  const ratio = boardWidth / boardHeight
  if (ratio >= 1) return { width: maxSide, height: Math.round(maxSide / ratio) }
  return { width: Math.round(maxSide * ratio), height: maxSide }
}

/** True when viewport point (x, y) lies on the minimap in the bottom-right corner, or close to it. */
export function isPointOnMinimap(x: number, y: number, geometry: BoardGeometry): boolean {
  'worklet'
  const map = minimapSize(geometry.boardWidth, geometry.boardHeight)
  const bottom = visibleHeight(geometry)
  return (
    x >= geometry.viewportWidth - map.width - MINIMAP_REACH_PT &&
    y >= bottom - map.height - MINIMAP_REACH_PT &&
    y <= bottom
  )
}
