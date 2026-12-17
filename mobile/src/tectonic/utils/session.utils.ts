import {
  eraseTectonic,
  placeTectonic,
  selectTectonic,
  toggleTectonicNote,
  undoTectonic,
  type TectonicGame,
  type TectonicSession,
} from '@sudoku/core'

/**
 * A game and the screen state around it. The core game has no pause, so pause belongs to the screen and the saved game
 * does not keep it (a resumed game starts paused only when the app left the foreground, and the player resumes it).
 * board is the game at its last change other than time: a clock tick keeps the same board object, so the grid does not
 * render each second. Its playedMs is stale: read game.playedMs for the time.
 */
export type Session = {
  game: TectonicSession
  board: TectonicSession
  paused: boolean
  /** Digit keys write notes instead of numbers. It belongs to the screen, not to the rules, and the saved game does not keep it. */
  notesMode: boolean
}

export type SessionAction =
  | { type: 'select'; cell: number }
  | { type: 'digit'; digit: number }
  | { type: 'erase' }
  | { type: 'undo' }
  | { type: 'toggleNotesMode' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'tick'; elapsedMs: number }

export function startSession(game: TectonicSession): Session {
  return { game, board: game, paused: false, notesMode: false }
}

/** The core returns the same game when an action changes nothing. The session then stays the same too. */
function through(session: Session, change: (game: TectonicGame) => TectonicGame): Session {
  const next = change(session.game)
  return next === session.game ? session : { ...session, game: { ...session.game, ...next } }
}

function step(session: Session, action: SessionAction): Session {
  const { game, paused } = session
  if (action.type === 'resume') return paused ? { ...session, paused: false } : session
  if (action.type === 'pause') return paused || game.status !== 'playing' ? session : { ...session, paused: true }
  if (paused) return session
  switch (action.type) {
    case 'select':
      return through(session, (current) => selectTectonic(current, action.cell))
    case 'digit':
      return through(session, (current) =>
        session.notesMode ? toggleTectonicNote(current, action.digit) : placeTectonic(current, action.digit),
      )
    case 'toggleNotesMode':
      return game.status === 'playing' ? { ...session, notesMode: !session.notesMode } : session
    case 'erase':
      return through(session, eraseTectonic)
    case 'undo':
      return through(session, undoTectonic)
    case 'tick':
      if (game.status !== 'playing') return session
      return { ...session, game: { ...game, playedMs: game.playedMs + action.elapsedMs } }
  }
}

export function reduceSession(session: Session, action: SessionAction): Session {
  const next = step(session, action)
  if (action.type === 'tick' || next.board === next.game) return next
  return { ...next, board: next.game }
}

export function canUndo(game: TectonicGame): boolean {
  return undoTectonic(game) !== game
}

export function canErase(game: TectonicGame): boolean {
  return eraseTectonic(game) !== game
}
