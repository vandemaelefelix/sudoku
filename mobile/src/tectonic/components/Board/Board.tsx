import { type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'
import type { TectonicLayout } from '@sudoku/core'
import { ZoomableBoard } from '@/gameKit/components/ZoomableBoard'
import { isZoomEnabled } from '@/gameKit/utils/boardCamera.utils'
import { Grid } from '@/tectonic/components/Grid'
import { PauseLayer } from '@/tectonic/components/PauseLayer'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { hintHighlight } from '@/tectonic/utils/hint.utils'
import { cellSizeIn } from '@/utils/tectonicBoardSize.utils'
import { contentInset } from '@/theme/content'
import { styles } from './Board.styles'

function ZoomedGameBoard({
  layout,
  cellSize,
  outer,
  children,
}: {
  layout: TectonicLayout
  cellSize: number
  outer: number
  children: ReactNode
}) {
  const { board, hint, selectedByTap } = useGameState()
  const { select } = useGameActions()
  const selected = board.selected
  const areaOf = useCallback(
    (cell: number) => {
      const region = layout.regionOf[cell]
      return region === undefined ? null : (layout.regions[region] ?? null)
    },
    [layout],
  )
  const focusCells = useMemo(() => {
    const highlight = hintHighlight(hint)
    if (highlight === null) return null
    const merged = new Set<number>([...highlight.focus, ...highlight.pattern, ...highlight.target])
    return merged.size > 0 ? [...merged] : null
  }, [hint])
  const focusKey = hint === null ? null : `${hint.step}-${hint.rung}-${focusCells?.join(',') ?? ''}`
  return (
    <ZoomableBoard
      overlay={<PauseLayer />}
      fitCell={cellSize}
      rows={layout.rows}
      cols={layout.cols}
      outer={outer}
      bleed={contentInset(UnistylesRuntime.getTheme(), UnistylesRuntime.screen.width)}
      selectedCell={selected}
      selectionFromTap={selectedByTap}
      onTapCell={select}
      marksTaps
      blurred
      areaOf={areaOf}
      focusCells={focusCells}
      focusKey={focusKey}
      zoomsToFocus
      testID="tectonic-board-zoom"
    >
      {children}
    </ZoomableBoard>
  )
}

/**
 * The space between the header and the tools. The grid takes the largest cells that fit.
 * Board reads no game state on small boards, so a move renders only the grid and the pause layer.
 */
export function Board({ layout }: { layout: TectonicLayout }) {
  const board = useRef<View>(null)
  const [space, setSpace] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const box = board.current?.getBoundingClientRect?.()
    if (box !== undefined) setSpace({ width: box.width, height: box.height })
  }, [])
  const measure = ({ nativeEvent }: LayoutChangeEvent) => setSpace(nativeEvent.layout)
  const { outer } = UnistylesRuntime.getTheme().shape.gridLine
  const cellSize = cellSizeIn(space.width, space.height, layout, 2 * outer)
  const grid = cellSize > 0 && (
    <View testID="tectonic-board-grid">
      <Grid layout={layout} cellSize={cellSize} />
      {!isZoomEnabled(cellSize) && <PauseLayer />}
    </View>
  )
  return (
    <View
      ref={board}
      testID="tectonic-board"
      style={[styles.board, isZoomEnabled(cellSize) && styles.underChrome]}
      onLayout={measure}
    >
      {cellSize > 0 &&
        (isZoomEnabled(cellSize) ? (
          <ZoomedGameBoard layout={layout} cellSize={cellSize} outer={outer}>
            {grid}
          </ZoomedGameBoard>
        ) : (
          grid
        ))}
    </View>
  )
}
