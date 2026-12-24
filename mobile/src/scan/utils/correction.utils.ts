import { lineWidths } from '@/gameKit/utils/boardLines.utils'
import { correctionFrame, type Insets } from '@/gameKit/utils/correctionLayout.utils'
import type { CorrectionLayout } from '@/gameKit/utils/correctionLayout.types'
import type { Rect, ViewSize } from '@/utils/geometry.utils'
import type { CellResult } from '@/scanner'
import { PaintStyle, Skia, type SkCanvas, type SkPaint } from '@shopify/react-native-skia'
import { project, type Homography } from '@/utils/homography.utils'
import { REVIEW_CONFIDENCE } from '@/scan/constants/correction.constants'
import { type EffectLattice, SUDOKU_LATTICE } from '@/scan/effects/common/lattice'
import type { Theme } from '@/theme/theme.types'

export type { CorrectionLayout, Insets }

/**
 * Points, not rounded. The transition and the correction screen both read this, so the last frame matches the screen.
 * The frame (bar, title, panel) is the same for both games. Here the grid is the largest square in the board space.
 */
export function correctionLayout(
  view: ViewSize,
  insets: Insets,
  titleBlock = 0,
  panelEdge = 0,
  content = Infinity,
): CorrectionLayout {
  'worklet'
  const frame = correctionFrame(view, insets, titleBlock, panelEdge, content)
  const { boardTop, boardBottom, contentLeft, contentWidth } = frame
  const side = Math.max(0, Math.min(contentWidth, boardBottom - boardTop))
  const grid: Rect = { x: contentLeft + (contentWidth - side) / 2, y: boardTop, width: side, height: side }
  return { bar: frame.bar, title: frame.title, grid, panel: frame.panel, panelInset: frame.panelInset }
}

/** given and entry hold a digit. notes: the paper cell has pencil marks, the game loads it empty. */
export type CellStyle = 'given' | 'entry' | 'notes' | 'empty'

export type CellLook = { digit: string; style: CellStyle; uncertain: boolean }

/** threshold: the ring threshold. A cell below it, or with a digit and a kind that do not fit, gets a ring. */
export function cellLook(cell: CellResult, threshold: number = REVIEW_CONFIDENCE): CellLook {
  'worklet'
  const uncertain = cell.confidence < threshold || !cell.validPair
  if (cell.kind === 'notes' && cell.digit === 0) return { digit: '', style: 'notes', uncertain }
  if (cell.digit === 0 || cell.kind === 'none' || cell.kind === 'notes') return { digit: '', style: 'empty', uncertain }
  return { digit: String(cell.digit), style: cell.kind === 'printed' ? 'given' : 'entry', uncertain }
}

/** True for a look that shows a digit. */
export function hasDigit(look: CellLook): boolean {
  return look.style === 'given' || look.style === 'entry'
}

export function cellsToCheck(looks: readonly CellLook[]): number {
  return looks.filter((look) => look.uncertain).length
}

/** The colours and widths (points) of the grid lines. frame: the outer square. box: the lines between the 3 × 3 boxes. */
export type GridLineStyle = {
  frame: string
  box: string
  cell: string
  frameWidth: number
  boxWidth: number
  cellWidth: number
}

/**
 * side: the side of the square that holds the lines, in points. cols: the columns of the grid. ratio: the pixels per point.
 * Small cells get the narrower lines of BoardLines, so the board that takes over shows the same widths.
 */
export function gridLineStyle(theme: Theme, side: number, cols: number, ratio: number): GridLineStyle {
  const { grid } = theme.components
  const { gridLine } = theme.shape
  const cellSize = (side - 2 * gridLine.outer) / cols
  const { wall, line } = lineWidths(cellSize, { wall: gridLine.box, line: gridLine.cell }, ratio)
  return {
    frame: grid.frame,
    box: grid.boxLine,
    cell: grid.cellLine,
    frameWidth: gridLine.outer,
    boxWidth: wall,
    cellWidth: line,
  }
}

/**
 * The homography of the board lines: the unit square onto a square of `side` points at the origin. Each edge moves in by
 * half the frame width, so the canvas does not clip the frame. The last frame of the transition must equal it (`insetUnit`).
 */
export function boardLinesMatrix(side: number, frameWidth: number): Homography {
  'worklet'
  const inset = frameWidth / 2
  return [side - 2 * inset, 0, inset, 0, side - 2 * inset, inset, 0, 0]
}

/** 0: a cell line, 1: a box line, 2: a frame line. i: the line index, 0..count. box: the cells between box lines, 0 for none. */
function lineKind(i: number, count: number, box: number): number {
  'worklet'
  if (i === 0 || i === count) return 2
  return box > 0 && i % box === 0 ? 1 : 0
}

/**
 * Draws the lines of the grid that m maps the unit square onto: rows + 1 across and cols + 1 down. A sudoku has 20.
 * A lattice has box lines only when its box is above 0. grow 0..1: each line grows from its middle.
 */
export function drawGridLines(
  canvas: SkCanvas,
  paint: SkPaint,
  m: Homography,
  grow: number,
  style: GridLineStyle,
  lattice: EffectLattice = SUDOKU_LATTICE,
): void {
  'worklet'
  if (grow <= 0) return
  const from = 0.5 - grow / 2
  const to = 0.5 + grow / 2
  const { rows, cols, box } = lattice
  paint.setStyle(PaintStyle.Stroke)
  // The frame comes last and the cell lines first, so a crossing shows the stronger line.
  for (let kind = 0; kind <= 2; kind++) {
    paint.setColor(Skia.Color(kind === 2 ? style.frame : kind === 1 ? style.box : style.cell))
    paint.setStrokeWidth(kind === 2 ? style.frameWidth : kind === 1 ? style.boxWidth : style.cellWidth)
    for (let i = 0; i <= rows; i++) {
      if (lineKind(i, rows, box) !== kind) continue
      const t = i / rows
      const h0 = project(m, from, t)
      const h1 = project(m, to, t)
      canvas.drawLine(h0.x, h0.y, h1.x, h1.y, paint)
    }
    for (let i = 0; i <= cols; i++) {
      if (lineKind(i, cols, box) !== kind) continue
      const t = i / cols
      const v0 = project(m, t, from)
      const v1 = project(m, t, to)
      canvas.drawLine(v0.x, v0.y, v1.x, v1.y, paint)
    }
  }
}
