import { Tools as SharedTools } from '@/gameKit/components/Tools'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { canErase, canUndo } from '@/tectonic/utils/session.utils'

/** Undo, erase (TF-13), notes (TF-19) and hint (TF-24). */
export function Tools() {
  const { board, paused, notesMode, hint } = useGameState()
  const actions = useGameActions()
  const live = !paused && board.status === 'playing'
  return (
    <SharedTools
      playing={live}
      canUndo={live && canUndo(board)}
      canErase={live && canErase(board)}
      notesMode={notesMode}
      hintOpen={hint !== null}
      onUndo={actions.undo}
      onErase={actions.erase}
      onToggleNotesMode={actions.toggleNotesMode}
      onHint={actions.hint}
      testID="tectonic-tools"
      toolTestIDPrefix="tectonic-tool"
    />
  )
}
