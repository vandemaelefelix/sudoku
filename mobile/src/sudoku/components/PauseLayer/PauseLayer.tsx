import { PauseLayer as SharedPauseLayer } from '@/gameKit/components/PauseLayer'
import { useGameActions } from '@/sudoku/hooks/useGameActions'
import { useGameState } from '@/sudoku/hooks/useGameState'

/** Covers the grid while the game is paused. A tap resumes the game. */
export function PauseLayer() {
  const { status } = useGameState().board
  const { resume } = useGameActions()
  return <SharedPauseLayer paused={status === 'paused'} onResume={resume} />
}
