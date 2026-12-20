import { useMemo } from 'react'
import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicLayout } from '@sudoku/core'
import { useGridIntro, type Intro } from '@/gameKit/hooks/useGridIntro'
import { useSelectionTile, type SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import type { Mark } from '@/gameKit/utils/mark.utils'
import { useCellPulse, type Pulse } from '@/hooks/usePulse'
import { useIntl } from '@/i18n/hooks/useIntl'
import { BoardLines } from '@/gameKit/components/BoardLines'
import { Cell } from '@/tectonic/components/Cell'
import { useTectonicAssists } from '@/tectonic/hooks/useTectonicAssists'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { boardEdges, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import { cellViews, type CellView } from '@/tectonic/utils/cell.utils'
import { cellLabel } from '@/tectonic/utils/cellLabel.utils'
import { hintHighlight } from '@/tectonic/utils/hint.utils'
import { styles } from './Grid.styles'

type CellRowsProps = {
  layout: TectonicLayout
  views: readonly CellView[]
  /** The side of a cell in points. */
  cellSize: number
  /** The accessibility label of a cell. */
  label(cell: number, view: CellView): string
  onSelect(cell: number): void
  interactive?: boolean
  pulse?: Pulse
  intro?: Intro
  tile?: SelectionTile
  mark?: Mark | null
  /** The cells draw no digit. The correction grid draws the digits in a layer of its own, so they can sweep in apart from the tints. */
  hideDigits?: boolean
  /** The frame draws nothing and the grid draws no walls or lines: the caller draws them. Together with a cell tint of -1 the cells show nothing but their content. */
  bare?: boolean
}

/** The framed rows of cells. The game grid and the settings preview both draw them. onSelect must keep its identity: memo skips unchanged cells. */
export function CellRows({
  layout,
  views,
  cellSize,
  label,
  onSelect,
  interactive = true,
  pulse,
  intro,
  tile,
  mark = null,
  hideDigits = false,
  bare = false,
}: CellRowsProps) {
  const { theme } = useUnistyles()
  const outer = theme.shape.gridLine.outer
  const board = useMemo(() => boardEdges(tectonicBoard(layout)), [layout])
  return (
    <View
      testID="tectonic-grid"
      style={bare ? styles.bareFrame : styles.frame}
      accessibilityElementsHidden={!interactive}
      importantForAccessibility={interactive ? 'auto' : 'no-hide-descendants'}
    >
      {Array.from({ length: layout.rows }, (_row, row) => (
        <View key={row} style={styles.row}>
          {views.slice(row * layout.cols, (row + 1) * layout.cols).map((view, column) => {
            const cell = row * layout.cols + column
            const marked = mark !== null && mark.cell === cell
            return (
              <Cell
                key={cell}
                cell={cell}
                cols={layout.cols}
                size={cellSize}
                {...view}
                {...(hideDigits ? { digit: 0 } : {})}
                label={label(cell, view)}
                {...(interactive && pulse ? { pulse } : {})}
                {...(interactive && intro ? { intro } : {})}
                {...(tile ? { tile } : {})}
                interactive={interactive}
                markKind={marked ? mark.kind : undefined}
                markId={marked ? mark.id : undefined}
                onSelect={onSelect}
              />
            )
          })}
        </View>
      ))}
      {!bare && (
        <BoardLines
          board={board}
          width={layout.cols * cellSize + 2 * outer}
          height={layout.rows * cellSize + 2 * outer}
          cell={cellSize}
          drawFrame={false}
        />
      )}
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
  const { board, paused, hint, mark, pulseTrigger } = useGameState()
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
  const pulse = useCellPulse(layout.rows * layout.cols, layout.cols, pulseTrigger)
  const intro = useGridIntro(layout.rows + layout.cols - 2)
  const selected = views.findIndex((view) => view.selected)
  const tile = useSelectionTile(selected === -1 ? null : selected, layout.cols, cellSize)
  return (
    <CellRows
      layout={layout}
      views={views}
      cellSize={cellSize}
      label={(cell, view) => cellLabel(intl, layout, cell, view)}
      onSelect={select}
      pulse={pulse}
      intro={intro}
      tile={tile}
      mark={mark}
    />
  )
}
