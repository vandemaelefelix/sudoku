import { memo, useMemo } from 'react'
import { Canvas, Group, Path, RoundedRect, Skia } from '@shopify/react-native-skia'
import { useDerivedValue } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { type BoardEdges, boardSegments, type Segment } from '@/gameKit/utils/boardLines.utils'
import type { BoardReveal } from '@/gameKit/utils/boardLines.utils'

function pathOf(segments: readonly Segment[]) {
  const path = Skia.Path.Make()
  for (const [x0, y0, x1, y1] of segments) path.moveTo(x0, y0).lineTo(x1, y1)
  return path
}

/**
 * The frame, the thin lines and the walls of the correction board, drawn in one canvas. A wall is not the border of a cell, so
 * the walls and the lines join cleanly at the crossings. The thin lines are one path and the walls another: a path draws its
 * overlaps once. The lines lie where the lines of the transition canvas end, so the walls draw over the empty grid.
 * board: the edges, which must keep their identity. width and height: the size of the board with its frame. reveal: the walls are
 * drawn from the top left corner. Undefined when all of them show. cell: the side of a cell, when the lines must lie on the cell
 * boundaries (the game grid). Without it they follow the transition canvas. drawFrame: the canvas draws the frame, when no view does.
 * widths: the width of the frame, of a wall and of a thin line in points. The default is the theme.
 * colours: the colour of the thin lines and of the walls and the frame. The default is the grid tokens of the theme.
 */
export const BoardLines = memo(function BoardLines({
  board,
  width,
  height,
  reveal,
  cell,
  drawFrame = true,
  widths,
  colours,
}: {
  board: BoardEdges
  width: number
  height: number
  reveal?: BoardReveal | undefined
  cell?: number
  drawFrame?: boolean
  widths?: { frame: number; wall: number; line: number }
  colours?: { line: string; wall: string }
}) {
  const { theme } = useUnistyles()
  const frame = widths?.frame ?? theme.shape.gridLine.outer
  const wallWidth = widths?.wall ?? theme.shape.gridLine.box
  const lineColour = colours?.line ?? theme.components.grid.cellLine
  const wallColour = colours?.wall ?? theme.components.grid.frame
  const lineWidth = widths?.line ?? theme.shape.gridLine.cell
  const { thin, walls } = useMemo(() => {
    const segments = boardSegments(board, width, height, frame, cell)
    return { thin: pathOf(segments.thin), walls: pathOf(segments.walls) }
  }, [board, width, height, frame, cell])
  // Reanimated follows the shared values that sit in a plain object of the closure: reveal.clock and reveal.resultsAt.
  const clip = useDerivedValue(() => {
    const drawn = reveal && !reveal.still ? reveal.wallsAt() : 1
    return { x: 0, y: 0, width: width * drawn, height: height * drawn }
  })
  const opacity = useDerivedValue(() => (reveal?.still ? reveal.wallsAt() : 1))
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
            r={theme.shape.radius.sm}
            style="stroke"
            strokeWidth={frame}
            color={wallColour}
          />
        )}
      </Group>
    </Canvas>
  )
})
