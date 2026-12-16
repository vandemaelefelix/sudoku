import type { ReactNode } from 'react'
import type { TectonicSession } from '@sudoku/core'
import { GameActionsContext, GameStateContext, GameTimeContext } from '@/tectonic/hooks/useTectonicGame'
import { useTectonicSession } from '@/tectonic/hooks/useTectonicSession'

type GameProviderProps = { start: TectonicSession; children: ReactNode }

/** Three contexts. A clock tick renders only the readers of the time. The actions never change. */
export function GameProvider({ start, children }: GameProviderProps) {
  const { state, playedMs, actions } = useTectonicSession(start)
  return (
    <GameActionsContext value={actions}>
      <GameStateContext value={state}>
        <GameTimeContext value={playedMs}>{children}</GameTimeContext>
      </GameStateContext>
    </GameActionsContext>
  )
}
