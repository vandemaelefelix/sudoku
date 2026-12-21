import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'
import type { TectonicLayout } from '@sudoku/core'
import { ZoomableBoard } from '@/gameKit/components/ZoomableBoard'
import { isZoomEnabled, zoomControlsHeight } from '@/gameKit/utils/boardCamera.utils'
import { Grid } from '@/tectonic/components/Grid'
import { PauseLayer } from '@/tectonic/components/PauseLayer'
import { useGameState } from '@/tectonic/hooks/useTectonicGame'
import { hintHighlight } from '@/tectonic/utils/hint.utils'
import { cellSizeIn } from '@/utils/tectonicBoardSize.utils'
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
  const selected = board.selected
  const selectedRegionCells = useMemo(() => {
    if (selected === null) return null
    const region = layout.regionOf[selected]
    return region === undefined ? null : (layout.regions[region] ?? null)
  }, [layout, selected])
  const focusCells = useMemo(() => {
    const highlight = hintHighlight(hint)
    if (highlight === null) return null
    const merged = new Set<number>([...highlight.focus, ...highlight.pattern, ...highlight.target])
    return merged.size > 0 ? [...merged] : null
  }, [hint])
  const focusKey = hint === null ? null : `${hint.step}-${hint.rung}-${focusCells?.join(',') ?? ''}`
  return (
    <ZoomableBoard
      fitCell={cellSize}
      rows={layout.rows}
      cols={layout.cols}
      outer={outer}
      selectedCell={selected}
      selectionFromTap={selectedByTap}
      selectedRegionCells={selectedRegionCells}
      focusCells={focusCells}
      focusKey={focusKey}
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
  const theme = UnistylesRuntime.getTheme()
  const { outer } = theme.shape.gridLine
  const fit = cellSizeIn(space.width, space.height, layout, 2 * outer)
  // The zoom buttons sit under the board, so a zoomed board gives them their height before it picks the cell size.
  const cellSize = isZoomEnabled(fit)
    ? cellSizeIn(space.width, space.height - zoomControlsHeight(theme.size.touch, theme.space.xs), layout, 2 * outer)
    : fit
  const content = cellSize > 0 && (
    <View testID="tectonic-board-grid">
      <Grid layout={layout} cellSize={cellSize} />
      <PauseLayer />
    </View>
  )
  return (
    <View ref={board} testID="tectonic-board" style={styles.board} onLayout={measure}>
      {cellSize > 0 &&
        (isZoomEnabled(cellSize) ? (
          <ZoomedGameBoard layout={layout} cellSize={cellSize} outer={outer}>
            {content}
          </ZoomedGameBoard>
        ) : (
          content
        ))}
    </View>
  )
}
