import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicSession } from '@sudoku/core'
import { BoardCardGrid } from '@/gameKit/components/BoardCardGrid'
import { FinishCardPanel, finishCardStyles } from '@/gameKit/components/FinishCard'
import type { LeaveCallback } from '@/gameKit/hooks/useLeave'
import { useSolveDelay } from '@/gameKit/hooks/useSolveDelay'
import { boardEdges, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameState, useGameTime } from '@/tectonic/hooks/useTectonicGame'
import { finishView, type FinishInfo } from '@/tectonic/utils/finish.utils'

type FinishCardProps = {
  info: FinishInfo
  /** A promise, so the caller can wait for the new game before the card goes. */
  onNewPuzzle: LeaveCallback
  onHome(): void
  now?: () => Date
}

const currentDate = () => new Date()

/** Shows when the game is won and its solve pulse is over (TF-18). Renders nothing in another state. */
export function FinishCard(props: FinishCardProps) {
  const { board } = useGameState()
  const shown = useSolveDelay(board.status === 'won', board.layout.rows + board.layout.cols - 2)
  if (!shown) return null
  return <Finish board={board} {...props} />
}

function Finish({ board, info, onNewPuzzle, onHome, now = currentDate }: FinishCardProps & { board: TectonicSession }) {
  const playedMs = useGameTime()
  const [finishedAt] = useState(now)
  const intl = useIntl()
  const { layout, givens, entries } = board
  const model = useMemo(() => tectonicBoard(layout), [layout])
  const edges = useMemo(() => boardEdges(model), [model])
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  const digits = useMemo(
    () => givens.map((given, cell) => ({ digit: given !== 0 ? given : entries[cell]!, given: given !== 0 })),
    [givens, entries],
  )
  const view = finishView(intl, board, playedMs, info, finishedAt)
  const extra = (
    <View style={finishCardStyles.footer}>
      <Text testID="tectonic-finish-size" style={finishCardStyles.source}>
        {intl.formatMessage({ id: 'tectonic.finish.size' }, { rows: board.layout.rows, cols: board.layout.cols })}
      </Text>
      {info.streak !== null && (
        <Text testID="tectonic-finish-streak" style={finishCardStyles.date}>
          {intl.formatMessage({ id: 'tectonic.finish.streak' }, { count: info.streak })}
        </Text>
      )}
    </View>
  )
  return (
    <FinishCardPanel
      view={view}
      grid={
        <BoardCardGrid
          model={model}
          edges={edges}
          digits={digits}
          tints={tints}
          digitSize={12}
          testIDPrefix="tectonic-card"
        />
      }
      extra={extra}
      onNewPuzzle={onNewPuzzle}
      onHome={onHome}
      scrimTestID="tectonic-finish"
      cardTestID="tectonic-finish-card"
      testIdPrefix="tectonic-finish"
    />
  )
}
