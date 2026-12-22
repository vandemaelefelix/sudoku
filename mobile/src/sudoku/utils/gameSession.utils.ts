import { needsSave, type Digit, type Game } from '@sudoku/core'
import { createManagedSession } from '@/gameKit/utils/gameSession.utils'
import { CLOCK_INTERVAL_MS, MAX_ELAPSED_MS } from '@/sudoku/constants/game.constants'
import type { HintCardAction } from './hintSession.utils'
import { reduceSession, startSession, type GameStart, type Session, type SessionAction } from './session.utils'

/** The moves of the player. The object keeps its identity for the whole game. */
export type GameActions = {
  select(cell: number): void
  digit(digit: Digit): void
  erase(): void
  undo(): void
  hint(): void
  /** The buttons of the hint card. */
  hintCard(action: HintCardAction): void
  toggleNotesMode(): void
  pause(): void
  resume(): void
}

/** Stores the game in progress. It returns at once and never throws: the UI never waits for a save. */
export type SaveGame = (game: Game) => void

/**
 * One game in progress, without React. The snapshot and subscribe pair fits React useSyncExternalStore.
 * The session keeps the order that a save needs: it counts the time first, then pauses, then saves.
 */
export type GameSession = {
  /** The same object until an action changes the session. */
  getSnapshot(): Session
  subscribe(listener: () => void): () => void
  actions: GameActions
  /**
   * Starts the clock and sends the saves. Without it, the session has no clock and saves nothing.
   * A save follows each move that needsSave counts. The returned function counts the last slice of time,
   * saves the game once more when it changed, and stops the clock (QR-11).
   * save null runs the clock only.
   */
  attach(save: SaveGame | null): () => void
  /**
   * The app left the foreground: counts the time, pauses the game and saves the paused game.
   * The game stays paused until the player resumes it.
   */
  background(): void
}

export function createGameSession(start: GameStart): GameSession {
  const managed = createManagedSession<Session, SessionAction, Game>(startSession(start), {
    reduce: reduceSession,
    gameOf: (s) => s.game,
    isClockRunning: (s) => s.game.status === 'playing',
    shouldSave: (lastSaved, s) => needsSave(lastSaved, s.game),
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
    hint: () => managed.dispatch({ type: 'hint' }),
    hintCard: (type) => managed.dispatch({ type }),
    toggleNotesMode: () => managed.dispatch({ type: 'toggleNotesMode' }),
    pause: managed.pause,
    resume: () => managed.dispatch({ type: 'resume' }),
  }

  return {
    getSnapshot: managed.getSnapshot,
    subscribe: managed.subscribe,
    actions,
    attach: managed.attach,
    background: managed.background,
  }
}
