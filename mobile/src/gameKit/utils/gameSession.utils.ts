import { CLOCK_INTERVAL_MS, MAX_ELAPSED_MS } from '@/gameKit/constants/game.constants'

export type SaveGame<TGame> = (game: TGame) => void

export type SessionAdapter<TSession, TAction, TGame> = {
  reduce(session: TSession, action: TAction): TSession
  gameOf(session: TSession): TGame
  isClockRunning(session: TSession): boolean
  shouldSave(lastSaved: TGame, session: TSession, action: TAction): boolean
  tickAction(elapsedMs: number): TAction
  pauseAction(): TAction
  clockIntervalMs?: number
  maxElapsedMs?: number
}

export type ManagedSession<TSession, TGame> = {
  getSnapshot(): TSession
  subscribe(listener: () => void): () => void
  dispatch(action: never): void
  pause(): void
  attach(save: SaveGame<TGame> | null): () => void
  background(): void
}

/**
 * Shared clock, save-point and foreground/background lifecycle for a game session.
 * Game-specific reducers and action maps wrap dispatch() and pause().
 */
export function createManagedSession<TSession, TAction, TGame>(
  initial: TSession,
  adapter: SessionAdapter<TSession, TAction, TGame>,
) {
  let session = initial
  const listeners = new Set<() => void>()
  let attached = false
  let save: SaveGame<TGame> | null = null
  let lastSaved = adapter.gameOf(session)
  let timer: ReturnType<typeof setInterval> | null = null
  let last = 0

  const saveGame = () => {
    const current = adapter.gameOf(session)
    if (save === null || current === lastSaved) return
    lastSaved = current
    save(current)
  }

  const clockIntervalMs = adapter.clockIntervalMs ?? CLOCK_INTERVAL_MS
  const maxElapsedMs = adapter.maxElapsedMs ?? MAX_ELAPSED_MS

  const syncClock = () => {
    const running = attached && adapter.isClockRunning(session)
    if (running && timer === null) {
      last = Date.now()
      timer = setInterval(flushClock, clockIntervalMs)
    } else if (!running && timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }

  const dispatch = (action: TAction) => {
    const previous = session
    session = adapter.reduce(session, action)
    if (session === previous) return
    syncClock()
    if (save !== null && adapter.shouldSave(lastSaved, session, action)) saveGame()
    listeners.forEach((listener) => listener())
  }

  function flushClock() {
    if (timer === null) return
    const now = Date.now()
    const elapsedMs = Math.min(now - last, maxElapsedMs)
    last = now
    dispatch(adapter.tickAction(elapsedMs))
  }

  const pause = () => {
    flushClock()
    dispatch(adapter.pauseAction())
  }

  return {
    getSnapshot: () => session,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    dispatch,
    pause,
    attach(nextSave: SaveGame<TGame> | null) {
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
