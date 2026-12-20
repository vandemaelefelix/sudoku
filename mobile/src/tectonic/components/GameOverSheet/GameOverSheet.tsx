import { formatClock } from '@sudoku/core'
import { GameOverSheet as SharedGameOverSheet } from '@/gameKit/components/GameOverSheet'
import type { LeaveCallback } from '@/gameKit/hooks/useLeave'
import { useGameState, useGameTime } from '@/tectonic/hooks/useTectonicGame'
import { rightCells } from '@/tectonic/utils/result.utils'

type GameOverSheetProps = {
  /** A promise, so the caller can wait for the new game before the sheet goes. */
  onRetry: LeaveCallback
  onNewPuzzle: LeaveCallback
  onHome(): void
}

/** Shows when the mistake limit ends the game (TF-14). Renders nothing in another state. */
export function GameOverSheet({ onRetry, onNewPuzzle, onHome }: GameOverSheetProps) {
  const { board } = useGameState()
  const time = formatClock(useGameTime())
  const total = board.layout.rows * board.layout.cols
  return (
    <SharedGameOverSheet
      lost={board.status === 'lost'}
      right={rightCells(board)}
      total={total}
      time={time}
      onRetry={onRetry}
      onNewPuzzle={onNewPuzzle}
      onHome={onHome}
      scrimTestID="tectonic-gameover"
      sheetTestID="tectonic-gameover-sheet"
      buttonTestIDPrefix="tectonic-gameover"
    />
  )
}
