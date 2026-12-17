import { formatClock, GRID_CELLS } from '@sudoku/core'
import { GameOverSheet as SharedGameOverSheet } from '@/gameKit/components/GameOverSheet'
import type { LeaveCallback } from '@/gameKit/hooks/useLeave'
import { useGameState } from '@/sudoku/hooks/useGameState'
import { useGameTime } from '@/sudoku/hooks/useGameTime'
import { rightCells } from '@/sudoku/utils/result.utils'

type GameOverSheetProps = {
  onRetry: LeaveCallback
  /** Without it, the sheet has no New puzzle button. */
  onNewPuzzle?: LeaveCallback | undefined
  onHome(): void
}

export function GameOverSheet({ onRetry, onNewPuzzle, onHome }: GameOverSheetProps) {
  const { board } = useGameState()
  const time = formatClock(useGameTime())
  return (
    <SharedGameOverSheet
      lost={board.status === 'lost'}
      right={rightCells(board)}
      total={GRID_CELLS}
      time={time}
      onRetry={onRetry}
      onNewPuzzle={onNewPuzzle}
      onHome={onHome}
    />
  )
}
