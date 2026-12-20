import { Tools as SharedTools } from '@/gameKit/components/Tools'
import { useGameActions } from '@/sudoku/hooks/useGameActions'
import { useGameState } from '@/sudoku/hooks/useGameState'
import { canErase, canUndo } from '@/sudoku/utils/session.utils'

export function Tools() {
  const { board, notesMode, hint } = useGameState()
  const actions = useGameActions()
  return (
    <SharedTools
      playing={board.status === 'playing'}
      canUndo={canUndo(board)}
      canErase={canErase(board)}
      notesMode={notesMode}
      hintOpen={hint !== null}
      onUndo={actions.undo}
      onErase={actions.erase}
      onToggleNotesMode={actions.toggleNotesMode}
      onHint={actions.hint}
    />
  )
}
