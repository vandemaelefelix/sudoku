import { useMemo, useState } from 'react'
import { valueAt, type Game } from '@sudoku/core'
import { BoardCardGrid } from '@/gameKit/components/BoardCardGrid'
import { FinishCardPanel } from '@/gameKit/components/FinishCard'
import type { LeaveCallback } from '@/gameKit/hooks/useLeave'
import { useSolveDelay } from '@/gameKit/hooks/useSolveDelay'
import { boardEdges, sudokuBoard } from '@/gameKit/utils/boardModel.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameState } from '@/sudoku/hooks/useGameState'
import { useGameTime } from '@/sudoku/hooks/useGameTime'
import { finishView, type FinishInfo } from '@/sudoku/utils/finish.utils'

type FinishCardProps = {
  info: FinishInfo
  /** Without it, the card has no New puzzle button. */
  onNewPuzzle?: LeaveCallback | undefined
  onHome(): void
  /** The date on the card. Tests give a fixed date. */
  now?: () => Date
}

const MODEL = sudokuBoard()
const EDGES = boardEdges(MODEL)
const DIGIT_SIZE = 15

const currentDate = () => new Date()

/** Renders nothing until the game is won and its solve pulse is over. This gate reads no time, so a tick does not render it. */
export function FinishCard(props: FinishCardProps) {
  const { board } = useGameState()
  const shown = useSolveDelay(board.status === 'won')
  if (!shown) return null
  return <Finish board={board} {...props} />
}

function Finish({ board, info, onNewPuzzle, onHome, now = currentDate }: FinishCardProps & { board: Game }) {
  const playedMs = useGameTime()
  const [finishedAt] = useState(now)
  const intl = useIntl()
  const digits = useMemo(
    () => board.givens.map((given, cell) => ({ digit: valueAt(board, cell), given: given !== 0 })),
    [board],
  )
  const view = finishView(intl, board, playedMs, info, finishedAt)
  return (
    <FinishCardPanel
      view={view}
      grid={<BoardCardGrid model={MODEL} edges={EDGES} digits={digits} digitSize={DIGIT_SIZE} testIDPrefix="card" />}
      onNewPuzzle={onNewPuzzle}
      onHome={onHome}
    />
  )
}
