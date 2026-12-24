import { memo, useMemo } from 'react'
import { PixelRatio, View } from 'react-native'
import { Canvas, Group, Path, RoundedRect, Skia } from '@shopify/react-native-skia'
import { useDerivedValue } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import {
  type BoardEdges,
  type BoardReveal,
  boardSegments,
  insideFrame,
  isOpaque,
  lineRects,
  lineWidths,
  type Segment,
} from '@/gameKit/utils/boardLines.utils'

function pathOf(segments: readonly Segment[]) {
  const path = Skia.Path.Make()
  for (const [x0, y0, x1, y1] of segments) path.moveTo(x0, y0).lineTo(x1, y1)
  return path
}

/**
 * The frame, the thin lines and the walls of a board. A wall is not the border of a cell, so the walls and the lines join
 * cleanly at the crossings. The walls draw over the thin lines, and the frame over both.
 * The lines are plain views: Android redraws a view sharp under a zoom, but stretches the bitmap of a Skia canvas. Only a
 * reveal draws in one canvas, because it clips the lines. Both draw the same segments, with square caps.
 * board: the edges, which must keep their identity. width and height: the size of the board with its frame. reveal: the walls are
 * drawn from the top left corner. Undefined when all of them show. cell: the side of a cell, when the lines must lie on the cell
 * boundaries (the game grid). Without it they follow the transition canvas. drawFrame: the lines draw the frame, when no view does.
 * widths: the width of the frame, of a wall and of a thin line in points. The default is the theme.
 * narrow: without widths, small cells get narrower walls and thin lines (lineWidths). False on a display board: its cells are
 * small for lack of room, not because the grid is big.
 * colours: the colour of the thin lines and of the walls and the frame. The default is the grid tokens of the theme.
 */
export const BoardLines = memo(function BoardLines({
  board,
  width,
  height,
  reveal,
  cell,
  drawFrame = true,
  narrow = true,
  widths,
  colours,
}: {
  board: BoardEdges
  width: number
  height: number
  reveal?: BoardReveal | undefined
  cell?: number
  drawFrame?: boolean
  narrow?: boolean
  widths?: { frame: number; wall: number; line: number }
  colours?: { line: string; wall: string }
}) {
  const { theme } = useUnistyles()
  const frame = widths?.frame ?? theme.shape.gridLine.outer
  const segments = useMemo(() => boardSegments(board, width, height, frame, cell), [board, width, height, frame, cell])
  const { gridLine } = theme.shape
  const themed = { wall: gridLine.box, line: gridLine.cell }
  const cellSize = cell ?? (width - 2 * frame) / board.cols
  const own = widths ?? (narrow ? lineWidths(cellSize, themed, PixelRatio.get()) : themed)
  const look: LinesLook = {
    width,
    height,
    frame,
    wallWidth: own.wall,
    lineWidth: own.line,
    lineColour: colours?.line ?? theme.components.grid.cellLine,
    wallColour: colours?.wall ?? theme.components.grid.frame,
    radius: theme.shape.radius.sm,
    drawFrame,
  }
  return reveal ? (
    <RevealLines segments={segments} reveal={reveal} {...look} />
  ) : (
    <SettledLines segments={segments} {...look} />
  )
})

type LinesLook = {
  width: number
  height: number
  frame: number
  wallWidth: number
  lineWidth: number
  lineColour: string
  wallColour: string
  radius: number
  drawFrame: boolean
}

type LinesProps = LinesLook & { segments: ReturnType<typeof boardSegments> }

function SettledLines({
  segments,
  width,
  height,
  frame,
  wallWidth,
  lineWidth,
  lineColour,
  wallColour,
  radius,
  drawFrame,
}: LinesProps) {
  const ratio = PixelRatio.get()
  const thin = useMemo(
    () => insideFrame(lineRects(segments.thin, lineWidth, ratio, isOpaque(lineColour)), width, height, frame, ratio),
    [segments, lineWidth, lineColour, width, height, frame, ratio],
  )
  const walls = useMemo(
    () => lineRects(segments.walls, wallWidth, ratio, isOpaque(wallColour)),
    [segments, wallWidth, wallColour, ratio],
  )
  return (
    <View
      testID="tectonic-board-lines"
      style={{ position: 'absolute', left: 0, top: 0, width, height }}
      pointerEvents="none"
    >
      {thin.map((rect) => (
        <View
          key={`${rect.left}:${rect.top}:${rect.width}`}
          testID="board-line-thin"
          style={{ position: 'absolute', backgroundColor: lineColour, ...rect }}
        />
      ))}
      {walls.map((rect) => (
        <View
          key={`${rect.left}:${rect.top}:${rect.width}`}
          testID="board-line-wall"
          style={{ position: 'absolute', backgroundColor: wallColour, ...rect }}
        />
      ))}
      {drawFrame && (
        <View
          testID="board-line-frame"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width,
            height,
            borderWidth: frame,
            // A view takes the outer radius. The stroke of the canvas takes the radius of its middle.
            borderRadius: radius + frame / 2,
            borderColor: wallColour,
          }}
        />
      )}
    </View>
  )
}

function RevealLines({
  segments,
  reveal,
  width,
  height,
  frame,
  wallWidth,
  lineWidth,
  lineColour,
  wallColour,
  radius,
  drawFrame,
}: LinesProps & { reveal: BoardReveal }) {
  const { thin, walls } = useMemo(() => ({ thin: pathOf(segments.thin), walls: pathOf(segments.walls) }), [segments])
  // Reanimated follows the shared values that sit in a plain object of the closure: reveal.clock and reveal.resultsAt.
  const clip = useDerivedValue(() => {
    const drawn = reveal.still ? 1 : reveal.wallsAt()
    return { x: 0, y: 0, width: width * drawn, height: height * drawn }
  })
  const opacity = useDerivedValue(() => (reveal.still ? reveal.wallsAt() : 1))
  return (
    <Canvas
      testID="tectonic-board-lines"
      style={{ position: 'absolute', left: 0, top: 0, width, height }}
      pointerEvents="none"
    >
      <Group clip={clip} opacity={opacity}>
        <Path path={thin} style="stroke" strokeWidth={lineWidth} strokeCap="square" color={lineColour} />
        <Path
          path={walls}
          style="stroke"
          strokeWidth={wallWidth}
          strokeCap="square"
          strokeJoin="miter"
          color={wallColour}
        />
        {drawFrame && (
          <RoundedRect
            x={frame / 2}
            y={frame / 2}
            width={width - frame}
            height={height - frame}
            r={radius}
            style="stroke"
            strokeWidth={frame}
            color={wallColour}
          />
        )}
      </Group>
    </Canvas>
  )
}
