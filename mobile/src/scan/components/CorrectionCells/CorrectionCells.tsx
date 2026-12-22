import { useCallback, useMemo } from 'react'
import { View } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'
import { BoardGrid } from '@/gameKit/components/BoardGrid'
import { sudokuBoard } from '@/gameKit/utils/boardModel.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useSweepReveal } from '@/scan/hooks/useSweepReveal'
import { correctionCellLabel } from '@/scan/utils/correctionLabels.utils'
import { type CellConfidence, correctionViews } from '@/scan/utils/correctionViews.utils'
import type { CellLook } from '@/scan/utils/correction.utils'
import type { SweepTiming } from '@/scan/utils/transition.utils'
import type { Pulse } from '@/hooks/usePulse'
import { CORRECTION_IDS, CORRECTION_LOOK } from './CorrectionCells.constants'

const MODEL = sudokuBoard(3, 3)
const NO_SELECT = () => {}

type CorrectionCellsProps = {
  /** The grid square on the screen, in points. */
  grid: { x: number; y: number; width: number }
  looks: readonly CellLook[]
  open: number | null
  conflicts: ReadonlySet<number>
  hints: Readonly<Record<number, number>>
  solution: readonly number[] | null
  confidences: readonly (CellConfidence | null)[] | null
  pulse: Pulse | undefined
  timing: SweepTiming
  /** Without it, the cells are not pressable: the transition shows them before the player can edit. */
  onSelect: ((cell: number) => void) | undefined
}

/**
 * The cells of the correction screen on the shared board grid. The grid is as wide as the grid square plus its frame, so a cell
 * is exactly a ninth of the square, as the lines of the transition canvas have it.
 */
export function CorrectionCells({
  grid,
  looks,
  open,
  conflicts,
  hints,
  solution,
  confidences,
  pulse,
  timing,
  onSelect,
}: CorrectionCellsProps) {
  const intl = useIntl()
  const reveal = useSweepReveal(timing)
  const { outer } = UnistylesRuntime.getTheme().shape.gridLine
  const views = useMemo(
    () => correctionViews({ looks, open, conflicts, hints, solution, confidences }),
    [looks, open, conflicts, hints, solution, confidences],
  )
  const label = useCallback(
    (cell: number) => correctionCellLabel(intl, cell, looks[cell]!, conflicts.has(cell), String(hints[cell] ?? '')),
    [intl, looks, conflicts, hints],
  )
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: grid.x - outer, top: grid.y - outer, width: grid.width + 2 * outer }}
    >
      <BoardGrid
        model={MODEL}
        views={views}
        width={grid.width + 2 * outer}
        look={CORRECTION_LOOK}
        label={label}
        onSelect={onSelect ?? NO_SELECT}
        disabled={onSelect === undefined}
        pulse={pulse}
        reveal={reveal}
        ids={CORRECTION_IDS}
        testIDPrefix="correction-cell"
        testID="correction-grid"
        bare
      />
    </View>
  )
}
