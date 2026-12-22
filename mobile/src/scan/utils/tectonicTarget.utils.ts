import { cellSizeIn } from '@/utils/tectonicBoardSize.utils'
import type { Rect, ViewSize } from '@/utils/geometry.utils'

/** The share of the view width of the square that stands in for a board without a size. */
const FALLBACK_SHARE = 0.8

/**
 * Where the board of the Tectonic correction screen sits, frame included: centred in the space for the board, with square
 * cells. The transition ends there. space: the board space of the correction screen, in view points. frame: the width of the
 * frame of the grid. Points, not rounded.
 */
export function tectonicBoardRect(
  view: ViewSize,
  space: Rect,
  lattice: { rows: number; cols: number },
  frame: number,
): Rect {
  'worklet'
  const cell = cellSizeIn(space.width, space.height, lattice)
  if (cell <= 0) {
    const side = FALLBACK_SHARE * view.width
    return { x: (view.width - side) / 2, y: space.y + (space.height - side) / 2, width: side, height: side }
  }
  const width = cell * lattice.cols + 2 * frame
  const height = cell * lattice.rows + 2 * frame
  return {
    x: space.x + (space.width - width) / 2,
    y: space.y + (space.height - height) / 2,
    width,
    height,
  }
}
