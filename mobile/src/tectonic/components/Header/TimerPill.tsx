import { TimerPill as SharedTimerPill } from '@/gameKit/components/TimerPill'
import { useGameActions, useGameState, useGameTime } from '@/tectonic/hooks/useTectonicGame'

/** The time played. It is also the pause button, until the game ends (TF-13). */
export function TimerPill() {
  const playedMs = useGameTime()
  const { board, paused } = useGameState()
  const { pause, resume } = useGameActions()
  return (
    <SharedTimerPill
      playedMs={playedMs}
      paused={paused}
      ended={board.status === 'lost' || board.status === 'won'}
      onPause={pause}
      onResume={resume}
      testID="tectonic-timer"
      pillTestID="tectonic-timer-pill"
      fillTestID="tectonic-timer-pill-fill"
    />
  )
}
