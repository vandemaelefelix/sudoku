import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import type { TectonicSession } from '@sudoku/core'
import type { GameState } from '@/tectonic/hooks/useTectonicGame'
import { useMoveHaptics } from '@/gameKit/hooks/useMoveHaptics'
import { createGameSession, type GameActions, type SaveGame } from '@/tectonic/utils/gameSession.utils'

/** The play screen gives the save. Without it, the game screen saves nothing. */
export const GameSaveContext = createContext<SaveGame | null>(null)

/** The three parts of a game. Each part keeps its identity until its own content changes. */
export type GameSessionView = { state: GameState; playedMs: number; actions: GameActions }

/**
 * One game in progress. start is read once, when the hook mounts. The rules, the clock and the saves live in
 * createGameSession. This hook runs the session while mounted and gives it the one AppState listener.
 */
export function useTectonicSession(start: TectonicSession): GameSessionView {
  const [session] = useState(() => createGameSession(start))
  const save = useContext(GameSaveContext)
  const { game, board, paused, notesMode, hint, move, mark, pulseTrigger, selectedByTap } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  )
  useEffect(() => session.attach(save), [session, save])
  useMoveHaptics(move, game.status === 'lost')
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') session.background()
    })
    return () => subscription.remove()
  }, [session])
  const state = useMemo<GameState>(
    () => ({ board, paused, notesMode, hint, mark, pulseTrigger, selectedByTap }),
    [board, paused, notesMode, hint, mark, pulseTrigger, selectedByTap],
  )
  return { state, playedMs: game.playedMs, actions: session.actions }
}
