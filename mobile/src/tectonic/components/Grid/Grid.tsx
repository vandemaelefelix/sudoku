import { useMemo } from 'react'
import { View } from 'react-native'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicLayout } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'
import { Cell } from '@/tectonic/components/Cell'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { cellViews } from '@/tectonic/utils/cell.utils'
import { cellLabel } from '@/tectonic/utils/cellLabel.utils'
import { styles } from './Grid.styles'

type GridProps = {
  layout: TectonicLayout
  /** The side of a cell in points. The Board gives the largest side that fits. */
  cellSize: number
}

/** The rows x cols cells. The tints come from the colouring function, so no two touching regions share one (TF-10). */
export function Grid({ layout, cellSize }: GridProps) {
  const { board, paused } = useGameState()
  const { select } = useGameActions()
  const intl = useIntl()
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  const views = useMemo(() => cellViews(board, tints, paused), [board, tints, paused])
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
                label={cellLabel(intl, layout, cell, view)}
                onSelect={select}
              />
            )
          })}
        </View>
      ))}
    </View>
  )
}
