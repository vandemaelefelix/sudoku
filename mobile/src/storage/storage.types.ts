import type { Game, GameType, TectonicSession } from '@sudoku/core'

/** One live game exists per game type (ADR-036). */
export type { GameType }
export type Level = 'easy' | 'medium' | 'hard' | 'expert'
export type PuzzleSource = 'generated' | 'scanned'
export type GameResult = 'won' | 'lost' | 'abandoned'

export type SavedProgress = {
  readonly id: string
  readonly level: Level
  readonly source: PuzzleSource
  /** The seed of a generated puzzle (ADR-011). Null for a scanned puzzle and for a game saved before migration 3. */
  readonly seed: number | null
  readonly game: Game
}

/** The game in progress of Tectonic. The saved game of Tectonic is a placeholder until its screen exists. */
export type TectonicProgress = Omit<SavedProgress, 'game'> & { readonly game: TectonicSession }

export type GameOf<T extends GameType> = T extends 'tectonic' ? TectonicSession : Game
export type ProgressOf<T extends GameType> = T extends 'tectonic' ? TectonicProgress : SavedProgress

/** The grid of a history entry. The best time is per (game, level, size) (ADR-023). */
export type GridSize = { readonly rows: number; readonly cols: number }

/** A Sudoku grid is always 9 by 9. */
export const SUDOKU_SIZE: GridSize = { rows: 9, cols: 9 }

/** What a reset removes: the history of one game, or of all games. */
export type ClearScope = GameType | 'all'

/**
 * The game and the grid that a stats query counts. Sudoku has one size, so the key needs none. A Tectonic key must
 * give its size, so a caller cannot mix the sizes (ADR-023, amendment 2026-12-15).
 */
export type GameKey = { readonly game: 'sudoku' } | { readonly game: 'tectonic'; readonly size: GridSize }

export const SUDOKU: GameKey = { game: 'sudoku' }

export function sizeOf(key: GameKey): GridSize {
  return key.game === 'sudoku' ? SUDOKU_SIZE : key.size
}

export type HistoryEntry = {
  /** The id of the game in progress that finished. */
  readonly id: string
  readonly level: Level
  readonly source: PuzzleSource
  /** The seed of a generated puzzle (ADR-011). Null for a scanned puzzle and for a game saved before migration 3. */
  readonly seed: number | null
  readonly result: GameResult
  readonly playedMs: number
  readonly mistakes: number
  readonly hintsUsed: number
  /** ISO 8601, UTC. */
  readonly finishedAt: string
}

/** A history entry with the timestamps that the sync compares (ADR-028). All times are ISO 8601, UTC. */
export type HistoryRecord = HistoryEntry & {
  /** The game and the grid size of the entry. The sync carries them (ADR-036). */
  readonly game: GameType
  readonly rows: number
  readonly cols: number
  /** Optional maximum region size of a generated Tectonic game. Null for Sudoku and old entries (ADR-036). */
  readonly maxRegionSize: number | null
  readonly createdAt: string
  readonly updatedAt: string
  /** Null for a live entry. A deleted entry still syncs, so other devices delete it too. */
  readonly deletedAt: string | null
}

/** Tests give fixed ids and times. The app gives UUIDs and the clock. */
export type StorageDeps = {
  newId: () => string
  /** ISO 8601, UTC. */
  now: () => string
}
