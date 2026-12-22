import { createContext, useContext } from 'react'
import type { GameActions } from '@/tectonic/utils/gameSession.utils'
import type { Session } from '@/tectonic/utils/session.utils'

/** The game without the time. A clock tick does not change it, so its readers do not render each second. */
export type GameState = Pick<
  Session,
  'board' | 'paused' | 'notesMode' | 'hint' | 'mark' | 'pulseTrigger' | 'selectedByTap'
>

export const GameStateContext = createContext<GameState | null>(null)
export const GameActionsContext = createContext<GameActions | null>(null)
export const GameTimeContext = createContext<number | null>(null)

function need<T>(value: T | null): T {
  if (value === null) throw new Error('A Tectonic game hook needs a GameProvider')
  return value
}

export function useGameState(): GameState {
  return need(useContext(GameStateContext))
}

export function useGameActions(): GameActions {
  return need(useContext(GameActionsContext))
}

/** The time played in milliseconds. It changes about once a second: read it only where the time shows. */
export function useGameTime(): number {
  return need(useContext(GameTimeContext))
}
