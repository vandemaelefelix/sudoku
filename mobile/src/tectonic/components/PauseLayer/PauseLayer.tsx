import { PauseLayer as SharedPauseLayer } from '@/gameKit/components/PauseLayer'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'

/** Covers the grid while the game is paused (TF-13). A tap resumes the game. */
export function PauseLayer() {
  const { paused } = useGameState()
  const { resume } = useGameActions()
  return <SharedPauseLayer paused={paused} onResume={resume} testID="tectonic-pause-layer" />
}
