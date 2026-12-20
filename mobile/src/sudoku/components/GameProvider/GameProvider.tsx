import type { ReactNode } from 'react'
import { GameActionsContext } from '@/sudoku/hooks/useGameActions'
import { useGameSession } from '@/sudoku/hooks/useGameSession'
import { GameStateContext } from '@/sudoku/hooks/useGameState'
import { GameTimeContext } from '@/sudoku/hooks/useGameTime'
import type { GameStart } from '@/sudoku/utils/session.utils'

type GameProviderProps = { start: GameStart; children: ReactNode }

/** Three contexts. A clock tick renders only the readers of the time. The actions never change. */
export function GameProvider({ start, children }: GameProviderProps) {
  const { state, playedMs, actions } = useGameSession(start)
  return (
    <GameActionsContext value={actions}>
      <GameStateContext value={state}>
        <GameTimeContext value={playedMs}>{children}</GameTimeContext>
      </GameStateContext>
    </GameActionsContext>
  )
}
