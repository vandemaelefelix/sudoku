import { useMemo } from 'react'
import { UnistylesRuntime } from 'react-native-unistyles'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicLayout } from '@sudoku/core'
import { BoardGrid } from '@/gameKit/components/BoardGrid'
import { useGridIntro, type Intro } from '@/gameKit/hooks/useGridIntro'
import { useSelectionTile, type SelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { boardEdges, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import type { Mark } from '@/gameKit/utils/mark.utils'
import { useCellPulse, type Pulse } from '@/hooks/usePulse'
import { useIntl } from '@/i18n/hooks/useIntl'
import { TECTONIC_DISPLAY_LOOK, TECTONIC_LOOK } from '@/tectonic/constants/board.constants'
import { useTectonicAssists } from '@/tectonic/hooks/useTectonicAssists'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { cellViews, type CellView } from '@/tectonic/utils/cell.utils'
import { cellLabel } from '@/tectonic/utils/cellLabel.utils'
import { hintHighlight } from '@/tectonic/utils/hint.utils'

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

/**
 * Rows of Tectonic cells from a layout and a cell size. It stays a thin wrapper over BoardGrid, because the settings
 * preview, the technique example and the scan correction grid still pass a layout and a cell size instead of a board model.
 * onSelect must keep its identity: memo skips unchanged cells.
 */
export function CellRows({
  layout,
  views,
  cellSize,
  label,
  hideDigits = false,
  interactive = true,
  ...rest
}: CellRowsProps) {
  const model = useMemo(() => tectonicBoard(layout), [layout])
  const edges = useMemo(() => boardEdges(model), [model])
  const shown = useMemo(() => (hideDigits ? views.map((view) => ({ ...view, digit: 0 })) : views), [hideDigits, views])
  const width = layout.cols * cellSize + 2 * UnistylesRuntime.getTheme().shape.gridLine.outer
  return (
    <BoardGrid
      model={model}
      edges={edges}
      views={shown}
      width={width}
      look={interactive ? TECTONIC_LOOK : TECTONIC_DISPLAY_LOOK}
      label={(cell) => label(cell, views[cell]!)}
      interactive={interactive}
      testIDPrefix="tectonic-cell"
      testID="tectonic-grid"
      {...rest}
    />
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
  const model = useMemo(() => tectonicBoard(layout), [layout])
  const edges = useMemo(() => boardEdges(model), [model])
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
    <BoardGrid
      model={model}
      edges={edges}
      views={views}
      width={layout.cols * cellSize + 2 * UnistylesRuntime.getTheme().shape.gridLine.outer}
      look={TECTONIC_LOOK}
      label={(cell, view) => cellLabel(intl, layout, cell, view)}
      onSelect={select}
      pulse={pulse}
      intro={intro}
      tile={tile}
      mark={mark}
      testIDPrefix="tectonic-cell"
      testID="tectonic-grid"
    />
  )
}
