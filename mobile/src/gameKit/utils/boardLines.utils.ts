import type { SharedValue } from 'react-native-reanimated'
import { FULL_LINES_CELL_PT, MIN_LINE_SCALE } from '@/gameKit/constants/boardLines.constants'

/** A line segment: x0, y0, x1, y1 in points. */
export type Segment = readonly [number, number, number, number]

/**
 * The edges between the cells of a board. Edge k lies right of the cell (r, c), or below it when down. thick[k]: a wall (true) or a
 * thin line (false). A Draft has this shape.
 */
export type BoardEdges = {
  rows: number
  cols: number
  edges: readonly { r: number; c: number; down: boolean }[]
  thick: readonly boolean[]
}

/**
 * The place of line i of count along an extent, in points. Without cell, the frame lines (i 0 and count) lie in half the frame
 * width and the others are spaced evenly between them: the transition canvas spaces its lines the same way (`insetUnit`), so its
 * last frame lies exactly under these lines. With cell, the lines lie on the cell boundaries, inside a frame of the given width.
 */
export function lineAt(i: number, count: number, extent: number, frame: number, cell?: number): number {
  'worklet'
  return cell === undefined ? frame / 2 + (i * (extent - frame)) / count : frame + i * cell
}

/**
 * The thin lines and the walls between the cells, on a board of width x height points with a frame of the given width. A wall
 * runs from crossing to crossing, so a path with square caps joins the walls and lines at every crossing. cell: see lineAt.
 */
export function boardSegments(
  board: BoardEdges,
  width: number,
  height: number,
  frame: number,
  cell?: number,
): { thin: Segment[]; walls: Segment[] } {
  const thin: Segment[] = []
  const walls: Segment[] = []
  const x = (i: number) => lineAt(i, board.cols, width, frame, cell)
  const y = (i: number) => lineAt(i, board.rows, height, frame, cell)
  board.edges.forEach(({ r, c, down }, k) => {
    const segment: Segment = down ? [x(c), y(r + 1), x(c + 1), y(r + 1)] : [x(c + 1), y(r), x(c + 1), y(r + 1)]
    ;(board.thick[k] ? walls : thin).push(segment)
  })
  return { thin, walls }
}

/** A rectangle of a line, in points. */
export type LineRect = { left: number; top: number; width: number; height: number }

type Box = { x0: number; y0: number; x1: number; y1: number }

/**
 * The widths of a wall and a thin line in points, for cells of cellSize points. Small cells get narrower lines, on whole
 * pixels. A scaled thin line stays at least 2 pixels narrower than a wall where the screen allows it: rounding would
 * otherwise make the two look alike. ratio: the pixels per point.
 */
export function lineWidths(
  cellSize: number,
  widths: { wall: number; line: number },
  ratio: number,
): { wall: number; line: number } {
  const scale = Math.max(MIN_LINE_SCALE, cellSize / FULL_LINES_CELL_PT)
  if (scale >= 1) return widths
  const wall = Math.max(1, Math.round(widths.wall * scale * ratio))
  const line = Math.max(1, Math.min(Math.round(widths.line * scale * ratio), wall - 2))
  return { wall: wall / ratio, line: line / ratio }
}

/** True for a #rrggbb colour. Two layers of it look like one. */
export function isOpaque(colour: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(colour)
}

/**
 * The segments of one colour as rectangles for views. Segments that touch on one line form one run. A run ends in square caps.
 * Without overlap, no two rectangles overlap, so a translucent colour draws once, like a path: the runs down stop at the
 * runs across. With overlap, the runs down go through: under a zoom, two views that abut show a seam. Use it only for an
 * opaque colour. lineWidth: in points. ratio: the pixels per point. All sides lie on whole pixels, so equal lines have
 * equal widths.
 */
export function lineRects(segments: readonly Segment[], lineWidth: number, ratio: number, overlap = false): LineRect[] {
  const size = Math.max(1, Math.round(lineWidth * ratio))
  const start = (centre: number) => Math.round(centre * ratio - size / 2)
  const lines = new Map<string, { across: boolean; at: number; spans: [number, number][] }>()
  for (const [x0, y0, x1, y1] of segments) {
    const across = y0 === y1
    const at = across ? y0 : x0
    const key = `${across}:${at}`
    const line = lines.get(key) ?? { across, at, spans: [] }
    line.spans.push(across ? [x0, x1] : [y0, y1])
    lines.set(key, line)
  }
  const rows: Box[] = []
  const columns: Box[] = []
  for (const { across, at, spans } of lines.values()) {
    const runs: [number, number][] = []
    for (const [from, to] of spans.sort((a, b) => a[0] - b[0])) {
      const last = runs[runs.length - 1]
      if (last !== undefined && from <= last[1]) last[1] = Math.max(last[1], to)
      else runs.push([from, to])
    }
    const side = start(at)
    for (const [from, to] of runs) {
      if (across) rows.push({ x0: start(from), y0: side, x1: start(to) + size, y1: side + size })
      else columns.push({ x0: side, y0: start(from), x1: side + size, y1: start(to) + size })
    }
  }
  const boxes = [...rows]
  if (overlap) boxes.push(...columns)
  for (const column of overlap ? [] : columns) {
    let y0 = column.y0
    const crossing = rows.filter(
      (row) => row.x0 < column.x1 && row.x1 > column.x0 && row.y0 < column.y1 && row.y1 > column.y0,
    )
    for (const row of crossing.sort((a, b) => a.y0 - b.y0)) {
      if (row.y0 > y0) boxes.push({ ...column, y0, y1: row.y0 })
      y0 = row.y1
    }
    if (column.y1 > y0) boxes.push({ ...column, y0 })
  }
  return boxes.map(({ x0, y0, x1, y1 }) => ({
    left: x0 / ratio,
    top: y0 / ratio,
    width: (x1 - x0) / ratio,
    height: (y1 - y0) / ratio,
  }))
}

/** The part of each rectangle that lies inside the frame. A cap of a line would otherwise show on the frame. */
export function insideFrame(
  rects: readonly LineRect[],
  width: number,
  height: number,
  frame: number,
  ratio: number,
): LineRect[] {
  const edge = Math.round(frame * ratio) / ratio
  return rects.flatMap((rect) => {
    const left = Math.max(rect.left, edge)
    const top = Math.max(rect.top, edge)
    const right = Math.min(rect.left + rect.width, width - edge)
    const bottom = Math.min(rect.top + rect.height, height - edge)
    return right > left && bottom > top ? [{ left, top, width: right - left, height: bottom - top }] : []
  })
}

/**
 * What the lines canvas reads of a reveal: the walls draw from the top left corner as `wallsAt()` grows. With still, they fade in
 * instead. clock and resultsAt are the shared values that `wallsAt` reads: Reanimated follows them in a plain object, not in a
 * function. The Tectonic `Reveal` satisfies this type.
 */
export type BoardReveal = {
  clock: SharedValue<number>
  resultsAt: SharedValue<number>
  still: boolean
  wallsAt(): number
}
