import { cellSizeIn } from '@/tectonic/utils/boardSize.utils'
import type { Rect, ViewSize } from '@/utils/geometry.utils'

/** The room that the Tectonic correction screen leaves around its board, in points. */
export type BoardReserve = { top: number; bottom: number; side: number }

/** The share of the view width of the square that stands in for a board without a size. */
const FALLBACK_SHARE = 0.8

/**
 * Where the board of the Tectonic correction screen sits: centred in the space between its header and its continue button, with
 * square cells. The transition ends there. Points, not rounded.
 */
export function tectonicBoardRect(
  view: ViewSize,
  reserve: BoardReserve,
  lattice: { rows: number; cols: number },
): Rect {
  'worklet'
  const width = view.width - 2 * reserve.side
  const height = view.height - reserve.top - reserve.bottom
  const cell = cellSizeIn(width, height, lattice)
  if (cell <= 0) {
    const side = FALLBACK_SHARE * view.width
    return { x: (view.width - side) / 2, y: reserve.top + (height - side) / 2, width: side, height: side }
  }
  const boardWidth = cell * lattice.cols
  const boardHeight = cell * lattice.rows
  return {
    x: (view.width - boardWidth) / 2,
    y: reserve.top + (height - boardHeight) / 2,
    width: boardWidth,
    height: boardHeight,
  }
}
