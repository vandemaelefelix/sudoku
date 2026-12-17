import type { TectonicSession } from '@sudoku/core'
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
  let session = startSession(start)
  const listeners = new Set<() => void>()
  let attached = false
  let save: SaveGame | null = null
  let lastSaved = session.game
  let timer: ReturnType<typeof setInterval> | null = null
  let last = 0

  const saveGame = () => {
    if (save === null || session.game === lastSaved) return
    lastSaved = session.game
    save(session.game)
  }

  const syncClock = () => {
    const running = attached && session.game.status === 'playing' && !session.paused
    if (running && timer === null) {
      last = Date.now()
      timer = setInterval(flushClock, CLOCK_INTERVAL_MS)
    } else if (!running && timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }

  const dispatch = (action: SessionAction) => {
    const previous = session
    session = reduceSession(session, action)
    if (session === previous) return
    syncClock()
    // A finished game is saved at once: the repository moves it to the history.
    if (SAVED_ACTIONS.has(action.type) || session.game.status !== 'playing') saveGame()
    listeners.forEach((listener) => listener())
  }

  function flushClock() {
    if (timer === null) return
    const now = Date.now()
    const elapsedMs = Math.min(now - last, MAX_ELAPSED_MS)
    last = now
    dispatch({ type: 'tick', elapsedMs })
  }

  // The flush comes first: a paused session ignores a tick.
  const pause = () => {
    flushClock()
    dispatch({ type: 'pause' })
  }

  const actions: GameActions = {
    select: (cell) => dispatch({ type: 'select', cell }),
    digit: (digit) => dispatch({ type: 'digit', digit }),
    erase: () => dispatch({ type: 'erase' }),
    undo: () => dispatch({ type: 'undo' }),
    toggleNotesMode: () => dispatch({ type: 'toggleNotesMode' }),
    pause,
    resume: () => dispatch({ type: 'resume' }),
    hint: () => dispatch({ type: 'hint' }),
    hintCard: (type) => dispatch({ type }),
  }

  return {
    getSnapshot: () => session,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    actions,
    attach(nextSave) {
      attached = true
      save = nextSave
      syncClock()
      return () => {
        flushClock()
        saveGame()
        attached = false
        save = null
        syncClock()
      }
    },
    background() {
      pause()
      saveGame()
    },
  }
}
