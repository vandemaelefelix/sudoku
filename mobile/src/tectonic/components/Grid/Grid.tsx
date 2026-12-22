import { useCallback, useMemo } from 'react'
import { UnistylesRuntime } from 'react-native-unistyles'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicLayout } from '@sudoku/core'
import { BoardGrid } from '@/gameKit/components/BoardGrid'
import { useGridIntro } from '@/gameKit/hooks/useGridIntro'
import { useSelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { boardEdges, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import { useCellPulse } from '@/hooks/usePulse'
import { useIntl } from '@/i18n/hooks/useIntl'
import { TECTONIC_LOOK } from '@/tectonic/constants/board.constants'
import { useTectonicAssists } from '@/tectonic/hooks/useTectonicAssists'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { cellViews, type CellView } from '@/tectonic/utils/cell.utils'
import { cellLabel } from '@/tectonic/utils/cellLabel.utils'
import { hintHighlight } from '@/tectonic/utils/hint.utils'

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
  // It must keep its identity: a new one renders every row.
  const label = useCallback((cell: number, view: CellView) => cellLabel(intl, layout, cell, view), [intl, layout])
  return (
    <BoardGrid
      model={model}
      edges={edges}
      views={views}
      width={layout.cols * cellSize + 2 * UnistylesRuntime.getTheme().shape.gridLine.outer}
      look={TECTONIC_LOOK}
      label={label}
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
