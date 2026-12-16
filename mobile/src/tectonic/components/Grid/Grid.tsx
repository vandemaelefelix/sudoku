import { useMemo } from 'react'
import { View } from 'react-native'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicLayout } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'
import { Cell } from '@/tectonic/components/Cell'
import { useRegionPulse, type RegionPulse } from '@/tectonic/hooks/useRegionPulse'
import { useTectonicAssists } from '@/tectonic/hooks/useTectonicAssists'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { hintHighlight } from '@/tectonic/utils/hint.utils'
import { cellViews, type CellView } from '@/tectonic/utils/cell.utils'
import { cellLabel } from '@/tectonic/utils/cellLabel.utils'
import { styles } from './Grid.styles'

type CellRowsProps = {
  layout: TectonicLayout
  views: readonly CellView[]
  /** The side of a cell in points. */
  cellSize: number
  /** The accessibility label of a cell. */
  label(cell: number, view: CellView): string
  onSelect(cell: number): void
  /** The pulse of the completed regions. The settings preview has none. */
  pulse?: RegionPulse | null
}

/** The framed rows of cells. The game grid and the settings preview both draw them. onSelect must keep its identity: memo skips unchanged cells. */
export function CellRows({ layout, views, cellSize, label, onSelect, pulse = null }: CellRowsProps) {
  return (
    <View testID="tectonic-grid" style={styles.frame}>
      {Array.from({ length: layout.rows }, (_row, row) => (
        <View key={row} style={styles.row}>
          {views.slice(row * layout.cols, (row + 1) * layout.cols).map((view, column) => {
            const cell = row * layout.cols + column
            return (
              <Cell
                key={cell}
                cell={cell}
                size={cellSize}
                {...view}
                label={label(cell, view)}
                pulse={pulse?.cells.has(cell) ? pulse.id : 0}
                onSelect={onSelect}
              />
            )
          })}
        </View>
      ))}
    </View>
  )
}

type GridProps = {
  layout: TectonicLayout
  /** The side of a cell in points. The Board gives the largest side that fits. */
  cellSize: number
}

/** The rows x cols cells. The tints come from the colouring function, so no two touching regions share one (TF-10). */
export function Grid({ layout, cellSize }: GridProps) {
  const { board, paused, hint } = useGameState()
  const { select } = useGameActions()
  const { assists } = useTectonicAssists()
  const intl = useIntl()
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  // The highlight keeps its identity while the hint does, so a selection makes no new highlight.
  const highlight = useMemo(() => hintHighlight(hint), [hint])
  const views = useMemo(
    () => cellViews(board, tints, paused, assists, highlight),
    [board, tints, paused, assists, highlight],
  )
  const pulse = useRegionPulse(board)
  return (
    <CellRows
      layout={layout}
      views={views}
      cellSize={cellSize}
      label={(cell, view) => cellLabel(intl, layout, cell, view)}
      onSelect={select}
      pulse={pulse}
    />
  )
}
