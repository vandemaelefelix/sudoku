import { TimerPill as SharedTimerPill } from '@/gameKit/components/TimerPill'
import { useGameActions } from '@/sudoku/hooks/useGameActions'
import { useGameState } from '@/sudoku/hooks/useGameState'
import { useGameTime } from '@/sudoku/hooks/useGameTime'

/** The time played. It is also the pause button, until the game ends. */
export function TimerPill() {
  const playedMs = useGameTime()
  const { status } = useGameState().board
  const { pause, resume } = useGameActions()
  return (
    <SharedTimerPill
      playedMs={playedMs}
      paused={status === 'paused'}
      ended={status === 'lost' || status === 'won'}
      onPause={pause}
      onResume={resume}
    />
  )
}
