import {
  fromSavedGame,
  fromTectonicSavedGame,
  toSavedGame,
  toTectonicSavedGame,
  type Game,
  type TectonicSession,
} from '@sudoku/core'
import type { GameType } from './storage.types'

/** The game of a stored game. A Tectonic game has a layout and a Sudoku game has none. */
export function gameTypeOf(game: Game | TectonicSession): GameType {
  return 'layout' in game ? 'tectonic' : 'sudoku'
}

export function isTectonic(game: Game | TectonicSession): game is TectonicSession {
  return gameTypeOf(game) === 'tectonic'
}

/** The saved game as the text of the column `saved_game`. */
export function encodeGame(game: Game | TectonicSession): string {
  return JSON.stringify(isTectonic(game) ? toTectonicSavedGame(game) : toSavedGame(game))
}

/** Throws when the text is not a saved game of `gameType` (TF-62). */
export function decodeGame(gameType: GameType, text: string): Game | TectonicSession {
  const value: unknown = JSON.parse(text)
  return gameType === 'tectonic' ? fromTectonicSavedGame(value) : fromSavedGame(value)
}

/** The grid of the history columns `rows` and `cols`. A Sudoku grid is 9 by 9. */
export function gridOf(game: Game | TectonicSession): { rows: number; cols: number } {
  return isTectonic(game) ? { rows: game.layout.rows, cols: game.layout.cols } : { rows: 9, cols: 9 }
}

/** The maximum region size of a generated Tectonic game, or null for Sudoku and scanned games (ADR-036). */
export function maxRegionSizeOf(game: Game | TectonicSession): number | null {
  return isTectonic(game) ? (game.maxRegionSize ?? null) : null
}

/** True when the player changed the game after the start (ADR-023). */
export function hasPlayed(game: Game | TectonicSession): boolean {
  return game.undoSteps.length > 0 || game.mistakes > 0 || game.hintsUsed > 0
}
