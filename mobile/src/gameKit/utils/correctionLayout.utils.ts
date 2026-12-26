import {
  CORRECTION_BAR_HEIGHT,
  CORRECTION_BOARD_TOP_GAP,
  CORRECTION_GAP,
  CORRECTION_MARGIN,
  PANEL_HEIGHT,
} from '@/gameKit/constants/correctionLayout.constants'
import type { CorrectionLayout } from '@/gameKit/utils/correctionLayout.types'
import type { Rect, ViewSize } from '@/utils/geometry.utils'

export type Insets = { top: number; bottom: number; left: number; right: number }

type CorrectionFrame = Omit<CorrectionLayout, 'grid'> & {
  boardTop: number
  boardBottom: number
  contentLeft: number
  contentWidth: number
}

/**
 * The parts of the correction screen that both games share: the bar, the title block and the panel. Points, not rounded.
 * boardTop: where the board space starts. boardBottom: where it ends, above the panel at its smallest. contentLeft and
 * contentWidth: the column of the bar and the board.
 * titleBlock: the theme token size.titleBlock. panelEdge: the theme token size.panelEdge, which adds to the panel height.
 * content: the theme token size.content, the widest content. An iPad centres the content in it.
 */
export function correctionFrame(
  view: ViewSize,
  insets: Insets,
  titleBlock = 0,
  panelEdge = 0,
  content = Infinity,
): CorrectionFrame {
  'worklet'
  const fullWidth = view.width - 2 * CORRECTION_MARGIN - insets.left - insets.right
  const contentWidth = Math.min(fullWidth, content)
  const panelInset = (fullWidth - contentWidth) / 2
  const contentLeft = insets.left + CORRECTION_MARGIN + panelInset
  const bar: Rect = { x: contentLeft, y: insets.top, width: contentWidth, height: CORRECTION_BAR_HEIGHT }
  const title: Rect = { x: contentLeft, y: bar.y + bar.height, width: contentWidth, height: titleBlock }
  const panelHeight = PANEL_HEIGHT + panelEdge + insets.bottom
  const panelTop = view.height - panelHeight
  const panel: Rect = { x: 0, y: panelTop, width: view.width, height: panelHeight }
  const boardTop = title.y + title.height + (titleBlock > 0 ? CORRECTION_GAP : CORRECTION_BOARD_TOP_GAP)
  return { bar, title, panel, panelInset, boardTop, boardBottom: panelTop - CORRECTION_GAP, contentLeft, contentWidth }
}

/**
 * The layout of a correction screen whose board is not square: the board space is the whole column between the title and the
 * panel, and the board fits itself into it. The scan transition ends on the board that sits in this space.
 */
export function boardSpaceLayout(
  view: ViewSize,
  insets: Insets,
  titleBlock = 0,
  panelEdge = 0,
  content = Infinity,
): CorrectionLayout {
  'worklet'
  const frame = correctionFrame(view, insets, titleBlock, panelEdge, content)
  const { boardTop, boardBottom, contentLeft, contentWidth } = frame
  const grid: Rect = { x: contentLeft, y: boardTop, width: contentWidth, height: Math.max(0, boardBottom - boardTop) }
  return { bar: frame.bar, title: frame.title, grid, panel: frame.panel, panelInset: frame.panelInset }
}

/**
 * The scale of a square board that keeps every cell above the panel, about the top of the board. 1: the panel does not cover
 * it. panelTop: the measured top of the panel, or null before it has one.
 */
export function boardFit(grid: Rect, panelTop: number | null): number {
  if (panelTop === null || grid.y + grid.height <= panelTop) return 1
  return Math.max(0, panelTop - CORRECTION_GAP - grid.y) / grid.height
}
