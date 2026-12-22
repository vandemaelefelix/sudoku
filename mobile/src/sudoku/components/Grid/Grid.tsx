import { useMemo, useState } from 'react'
import { BoardGrid } from '@/gameKit/components/BoardGrid'
import { useGridIntro } from '@/gameKit/hooks/useGridIntro'
import { useSelectionTile } from '@/gameKit/hooks/useSelectionTile'
import { boardEdges, sudokuBoard } from '@/gameKit/utils/boardModel.utils'
import type { BoardLook } from '@/gameKit/utils/cellView.utils'
import { usePulse } from '@/hooks/usePulse'
import { useIntl } from '@/i18n/hooks/useIntl'
import { SUDOKU_SHADE_OPACITY } from '@/sudoku/constants/board.constants'
import { useCellViews } from '@/sudoku/hooks/useCellViews'
import { useGameActions } from '@/sudoku/hooks/useGameActions'
import { useGameState } from '@/sudoku/hooks/useGameState'
import type { DigitSize, HintHighlight } from '@/sudoku/utils/cell.utils'
import { cellLabel } from '@/sudoku/utils/cellLabel.utils'
import { hintHighlight } from '@/sudoku/utils/hint.utils'
import { markOf } from '@/sudoku/utils/mark.utils'

const BOARD = sudokuBoard()
const EDGES = boardEdges(BOARD)

type GridProps = {
  /** false: a board to look at, for example a preview. VoiceOver skips it and no cell takes a tap. */
  interactive?: boolean
  digitSize?: DigitSize
  /** A fixed highlight for a display grid, such as the example of a technique page. Else the grid marks the open hint. */
  highlight?: HintHighlight
}

/**
 * The 9 x 9 board with 3 x 3 boxes, drawn by BoardGrid. A pulse runs in the cells, not here.
 * An interactive grid enters: its lines are there at once, and the digits sweep in from the top left (useGridIntro).
 * The props default to {}: GameScreen.renders.test calls Grid() as a plain function.
 */
export function Grid({ interactive = true, digitSize = 'full', highlight }: GridProps = {}) {
  const { board, move, hint } = useGameState()
  // The highlight keeps its identity while the hint does, so a clock tick or a selection makes no new views.
  const hinted = useMemo(() => highlight ?? hintHighlight(hint), [highlight, hint])
  const views = useCellViews(hinted)
  const intl = useIntl()
  const { select } = useGameActions()
  const pulse = usePulse(board, move)
  const intro = useGridIntro()
  const look = useMemo<BoardLook>(
    () => ({ shadeOpacity: SUDOKU_SHADE_OPACITY, digitSize, display: !interactive }),
    [digitSize, interactive],
  )
  // The tile of the selected cell moves from cell to cell, one cell size at a time.
  const [cellSize, setCellSize] = useState(0)
  const selected = views.findIndex((view) => view.selected)
  const tile = useSelectionTile(selected === -1 ? null : selected, BOARD.cols, cellSize)
  return (
    <BoardGrid
      model={BOARD}
      edges={EDGES}
      views={views}
      look={look}
      label={(cell, view) => cellLabel(intl, cell, view)}
      onSelect={select}
      interactive={interactive}
      pulse={pulse}
      intro={intro}
      tile={tile}
      // Only the marked cell gets the mark props, so memo renders that cell and the cell of the mark before.
      mark={interactive ? markOf(move) : null}
      onCellSize={setCellSize}
      testIDPrefix="cell"
      testID="grid"
    />
  )
}
