import { ClipOp, PaintStyle, Skia, StrokeCap, type SkCanvas, type SkPath } from '@shopify/react-native-skia'
import { lineProgress, tintAlpha, type RingGroup } from '@/home/utils/boardPreview.utils'
import type { Theme } from '@/theme/theme.types'
import { CALM_FADE_MS, NEW_CELL_ALPHA, NEW_CELL_MS, OLD_WALLS_MS, WALL_SHARE } from './BoardPreview.constants'

/** A ring of an example as Skia paths in cell units, so a new cell side builds nothing. */
type SceneRing = {
  ring: number
  fills: { tint: number; path: SkPath }[]
  walls: RingGroup['walls']
  wallPath: SkPath
}

export type Scene = { rows: number; cols: number; stagger: number; rings: SceneRing[] }

/** from: the size before the last step. The cells outside it are new. */
export type BoardSize = { rows: number; cols: number; fromRows: number; fromCols: number }

export type BoardFrame = {
  /** The side of a cell in points. */
  cell: number
  size: BoardSize
  /** Ms since the last step of the size. */
  age: number
  /** Ms since the areas appeared. */
  wave: number
  /** The opacity of the areas. It goes to 0 when the size changes. */
  areas: number
  scene: Scene | null
  /** The areas of the same size that the scene replaces. */
  previous: Scene | null
  /** Reduce Motion: every ring cross-fades at once. */
  calm: boolean
}

export function makeScene(rows: number, cols: number, stagger: number, groups: readonly RingGroup[]): Scene {
  const rings = groups.map(({ ring, cells, walls }) => {
    const fills = new Map<number, SkPath>()
    for (const { cell, tint } of cells) {
      const path = fills.get(tint) ?? Skia.Path.Make()
      fills.set(tint, path)
      const x = cell % cols
      const y = Math.floor(cell / cols)
      path
        .moveTo(x, y)
        .lineTo(x + 1, y)
        .lineTo(x + 1, y + 1)
        .lineTo(x, y + 1)
        .close()
    }
    const wallPath = Skia.Path.Make()
    for (const [x0, y0, x1, y1] of walls) wallPath.moveTo(x0, y0).lineTo(x1, y1)
    return { ring, walls, wallPath, fills: [...fills].map(([tint, path]) => ({ tint, path })) }
  })
  return { rows, cols, stagger, rings }
}

function solid(color: string) {
  const paint = Skia.Paint()
  paint.setColor(Skia.Color(color))
  return paint
}

/** The share of the walls that a scene draws when it has no wave. */
function whole(): number {
  'worklet'
  return 1
}

/** The paints of the game board (ADR-037): the cell fill, the region tints, the grid lines and the frame. */
export function makePaints(theme: Theme) {
  const stroke = (color: string) => {
    const paint = solid(color)
    paint.setStyle(PaintStyle.Stroke)
    paint.setStrokeCap(StrokeCap.Square)
    return paint
  }
  const { cell, grid } = theme.components
  return {
    fill: solid(cell.fill),
    tints: cell.regionTints.map(solid),
    line: solid(grid.cellLine),
    wall: stroke(grid.frame),
    frame: stroke(grid.frame),
    sheet: solid(theme.components.panel.fill),
    widths: theme.shape.gridLine,
  }
}

export type BoardPaints = ReturnType<typeof makePaints>

function drawTints(canvas: SkCanvas, scene: Scene, paints: BoardPaints, alpha: (ring: number) => number) {
  'worklet'
  for (const { ring, fills } of scene.rings) {
    const opacity = alpha(ring)
    if (opacity <= 0) continue
    for (const { tint, path } of fills) {
      const paint = paints.tints[tint]!
      paint.setAlphaf(opacity)
      canvas.drawPath(path, paint)
    }
  }
}

/** The walls of a scene. progress: the drawn share of the walls of a ring, from their start. */
function drawWalls(
  canvas: SkCanvas,
  scene: Scene,
  paints: BoardPaints,
  opacity: number,
  progress: (ring: number) => number,
) {
  'worklet'
  if (opacity <= 0) return
  paints.wall.setAlphaf(opacity)
  for (const { ring, walls, wallPath } of scene.rings) {
    const drawn = progress(ring)
    if (drawn >= 1) canvas.drawPath(wallPath, paints.wall)
    else if (drawn > 0) {
      for (const [x0, y0, x1, y1] of walls) {
        canvas.drawLine(x0, y0, x0 + (x1 - x0) * drawn, y0 + (y1 - y0) * drawn, paints.wall)
      }
    }
  }
}

/** Draws the board in the middle of a square box of `box` points. It runs on the UI thread. */
export function drawBoard(canvas: SkCanvas, frame: BoardFrame, paints: BoardPaints, box: number): void {
  'worklet'
  const { cell, size, scene, previous, calm, wave, areas } = frame
  const { rows, cols, fromRows, fromCols } = size
  const width = cols * cell
  const height = rows * cell
  const { outer, cell: thin, box: thick } = paints.widths
  const fade = Math.min(1, wave / CALM_FADE_MS)

  canvas.save()
  canvas.translate((box - width) / 2, (box - height) / 2)
  canvas.drawRect(Skia.XYWHRect(0, 0, width, height), paints.fill)

  if (areas > 0) {
    canvas.save()
    canvas.scale(cell, cell)
    // Areas of the size before can be larger than the board.
    canvas.clipRect(Skia.XYWHRect(0, 0, cols, rows), ClipOp.Intersect, true)
    if (previous) drawTints(canvas, previous, paints, () => areas)
    if (scene) {
      drawTints(canvas, scene, paints, (ring) => areas * (calm ? fade : tintAlpha(wave, ring, scene.stagger)))
    }
    canvas.restore()
  }

  for (let row = 1; row < rows; row++) {
    canvas.drawRect(Skia.XYWHRect(0, row * cell - thin / 2, width, thin), paints.line)
  }
  for (let col = 1; col < cols; col++) {
    canvas.drawRect(Skia.XYWHRect(col * cell - thin / 2, 0, thin, height), paints.line)
  }

  // New cells: the colour of the sheet over them, which goes away.
  const shown = NEW_CELL_ALPHA + (frame.age / NEW_CELL_MS) * (1 - NEW_CELL_ALPHA)
  if (shown < 1) {
    paints.sheet.setAlphaf(1 - shown)
    const oldWidth = Math.min(fromCols, cols) * cell
    const oldHeight = Math.min(fromRows, rows) * cell
    canvas.drawRect(Skia.XYWHRect(oldWidth, 0, width - oldWidth, height), paints.sheet)
    canvas.drawRect(Skia.XYWHRect(0, oldHeight, oldWidth, height - oldHeight), paints.sheet)
  }

  if (areas > 0) {
    canvas.save()
    canvas.scale(cell, cell)
    canvas.clipRect(Skia.XYWHRect(0, 0, cols, rows), ClipOp.Intersect, true)
    paints.wall.setStrokeWidth(Math.min(thick, Math.max(1, cell * WALL_SHARE)) / cell)
    if (previous) drawWalls(canvas, previous, paints, areas * (1 - Math.min(1, wave / OLD_WALLS_MS)), whole)
    if (scene) {
      const progress = calm ? whole : (ring: number) => lineProgress(wave, ring, scene.stagger)
      drawWalls(canvas, scene, paints, areas * (calm ? fade : 1), progress)
    }
    canvas.restore()
  }

  paints.frame.setStrokeWidth(outer)
  canvas.drawRect(Skia.XYWHRect(-outer / 2, -outer / 2, width + outer, height + outer), paints.frame)
  canvas.restore()
}
