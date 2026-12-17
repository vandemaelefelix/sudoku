import type { TectonicSession } from '@sudoku/core'
import { createManagedSession } from '@/gameKit/utils/gameSession.utils'
import { CLOCK_INTERVAL_MS, MAX_ELAPSED_MS } from '@/tectonic/constants/game.constants'
import type { HintCardAction } from './hintSession.utils'
import { reduceSession, startSession, type Session, type SessionAction } from './session.utils'

/** The moves of the player. The object keeps its identity for the whole game. */
export type GameActions = {
  select(cell: number): void
  digit(digit: number): void
  erase(): void
  undo(): void
  toggleNotesMode(): void
  pause(): void
  resume(): void
  hint(): void
  /** The buttons of the hint card. */
  hintCard(action: HintCardAction): void
}

/** Stores the game in progress. It returns at once and never throws: the UI never waits for a save. */
export type SaveGame = (game: TectonicSession) => void

/** The actions that change the board. Each one is a save point. A selection and the clock are not. */
const SAVED_ACTIONS: ReadonlySet<SessionAction['type']> = new Set([
  'digit',
  'erase',
  'undo',
  'hint',
  'hintMore',
  'hintAnswer',
  'hintNext',
  'hintFill',
  'hintErase',
])

/**
 * One game in progress, without React. The snapshot and subscribe pair fits React useSyncExternalStore.
 * The session counts the time first, then pauses, then saves.
 */
export type GameSession = {
  /** The same object until an action changes the session. */
  getSnapshot(): Session
  subscribe(listener: () => void): () => void
  actions: GameActions
  /**
   * Starts the clock and sends the saves. The returned function counts the last slice of time, saves the game once
   * more when it changed, and stops the clock. save null runs the clock only.
   */
  attach(save: SaveGame | null): () => void
  /** The app left the foreground: counts the time, pauses the game and saves it. */
  background(): void
}

export function createGameSession(start: TectonicSession): GameSession {
  const managed = createManagedSession<Session, SessionAction, TectonicSession>(startSession(start), {
    reduce: reduceSession,
    gameOf: (s) => s.game,
    isClockRunning: (s) => s.game.status === 'playing' && !s.paused,
    // A finished game is saved at once: the repository moves it to the history.
    shouldSave: (_lastSaved, s, action) => SAVED_ACTIONS.has(action.type) || s.game.status !== 'playing',
    tickAction: (elapsedMs) => ({ type: 'tick', elapsedMs }),
    pauseAction: () => ({ type: 'pause' }),
    clockIntervalMs: CLOCK_INTERVAL_MS,
    maxElapsedMs: MAX_ELAPSED_MS,
  })

  const actions: GameActions = {
    select: (cell) => managed.dispatch({ type: 'select', cell }),
    digit: (digit) => managed.dispatch({ type: 'digit', digit }),
    erase: () => managed.dispatch({ type: 'erase' }),
    undo: () => managed.dispatch({ type: 'undo' }),
    toggleNotesMode: () => managed.dispatch({ type: 'toggleNotesMode' }),
    pause: managed.pause,
    resume: () => managed.dispatch({ type: 'resume' }),
    hint: () => managed.dispatch({ type: 'hint' }),
    hintCard: (type) => managed.dispatch({ type }),
  }

  return {
    getSnapshot: managed.getSnapshot,
    subscribe: managed.subscribe,
    actions,
    attach: managed.attach,
    background: managed.background,
  }
}
