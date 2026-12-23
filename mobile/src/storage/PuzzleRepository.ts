import { GAME_TYPES, type Game, type TectonicSession } from '@sudoku/core'
import { devWarn, errorMessage } from '@/utils/log.utils'
import { insertHistoryEntry } from './historySql'
import { decodeGame, encodeGame, gameTypeOf, gridOf, hasPlayed, maxRegionSizeOf } from './savedGameCodec'
import type { SqlDatabase, SqlExecutor } from './sql.types'
import type {
  GameOf,
  GameResult,
  GameType,
  Level,
  ProgressOf,
  PuzzleSource,
  SavedProgress,
  StorageDeps,
  TectonicProgress,
} from './storage.types'
import type { WriteQueue } from './writeQueue'

type AnyGame = Game | TectonicSession
export type AnyProgress = SavedProgress | TectonicProgress

/** The input of start(). `gameType` and `game` must agree: the types and start() both check it. */
export type StartInput<T extends GameType = GameType> = {
  level: Level
  source: PuzzleSource
  seed?: number | null
  gameType: T
  game: GameOf<T>
  owner: string | null
}

/** The games in progress, one per game type (ADR-012, ADR-036). Screens use this interface, never SQL. */
export type PuzzleRepository = {
  /**
   * Starts a game in progress and discards the live game of the same game type. A game of the other type stays.
   * Rejects with a RangeError for a won or lost game, and for a `game` that is not of `gameType`.
   * peek() gives the new game as soon as start() returns, so a screen can open it while the write runs.
   * `owner` is the Clerk user ID at this start, or null when signed out.
   * The replaced game, when abandoned, gets it (ADR-028).
   */
  start<T extends GameType>(input: StartInput<T>): Promise<ProgressOf<T>>
  /** The game in progress of this game type, or null. A saved game that does not load gives null and stays in storage. */
  current<T extends GameType>(gameType: T): Promise<ProgressOf<T> | null>
  /**
   * Saves the game after a move. A won or lost game moves to the history in the same transaction.
   * Does nothing when `id` is not a game in progress. Rejects with a RangeError when `game` is not of the game type of `id`.
   * `owner` is the Clerk user ID at this save, or null when signed out. A finished game gets it (ADR-028).
   */
  save(id: string, game: AnyGame, owner: string | null): Promise<void>
  discard(id: string): Promise<void>
  /**
   * The game in progress of this game type as far as this repository knows, without a read: a screen can draw it in its first frame.
   * It follows every start, read, save and discard in call order, so a save on its way already counts.
   * undefined: nothing is known yet. Call current().
   */
  peek<T extends GameType>(gameType: T): ProgressOf<T> | null | undefined
}

/** The writes and reads of a repository that stores the games. insert writes a new game in progress with its id. */
type StoredPuzzles = {
  insert(gameType: GameType, progress: AnyProgress, owner: string | null): Promise<void>
  current(gameType: GameType): Promise<AnyProgress | null>
  save(id: string, game: AnyGame, owner: string | null): Promise<void>
  discard(id: string): Promise<void>
}

/**
 * Adds start() and peek() to a repository that stores the games. A current() that resolves after a later write
 * does not change peek(): its row can be older than the game of that write. A failed start, save or discard makes peek() unknown.
 */
export function withPeek(stored: StoredPuzzles, newId: () => string): PuzzleRepository {
  const latest: Record<GameType, AnyProgress | null | undefined> = { sudoku: undefined, tectonic: undefined }
  let writes = 0
  const typeOfId = (id: string) => GAME_TYPES.find((gameType) => latest[gameType]?.id === id)
  return {
    start: <T extends GameType>({ level, source, seed = null, gameType, game, owner }: StartInput<T>) => {
      if (gameTypeOf(game) !== gameType) {
        return Promise.reject(new RangeError(`A ${gameTypeOf(game)} game cannot start as a ${gameType} game`))
      }
      if (resultOf(game) !== null) return Promise.reject(new RangeError(`A ${game.status} game cannot start`))
      const started = { id: newId(), level, source, seed, game } as ProgressOf<T>
      writes += 1
      latest[gameType] = started
      return stored.insert(gameType, started, owner).then(
        () => started,
        (error: unknown) => {
          if (latest[gameType] === started) latest[gameType] = undefined
          throw error
        },
      )
    },
    current: async <T extends GameType>(gameType: T) => {
      const writesBefore = writes
      const progress = await stored.current(gameType)
      if (writes === writesBefore) latest[gameType] = progress
      return progress as ProgressOf<T> | null
    },
    save: (id, game, owner) => {
      const gameType = typeOfId(id)
      let expected: AnyProgress | null | undefined
      if (gameType !== undefined) {
        const known = latest[gameType]
        if (known && gameTypeOf(game) === gameType)
          latest[gameType] = resultOf(game) === null ? ({ ...known, game } as AnyProgress) : null
        expected = latest[gameType]
      }
      writes += 1
      return stored.save(id, game, owner).catch((error: unknown) => {
        if (gameType !== undefined && latest[gameType] === expected) latest[gameType] = undefined
        throw error
      })
    },
    discard: (id) => {
      const gameType = typeOfId(id)
      if (gameType !== undefined) latest[gameType] = null
      writes += 1
      return stored.discard(id).catch((error: unknown) => {
        if (gameType !== undefined && latest[gameType] === null) latest[gameType] = undefined
        throw error
      })
    },
    peek: <T extends GameType>(gameType: T) => latest[gameType] as ProgressOf<T> | null | undefined,
  }
}

export function resultOf(game: AnyGame): GameResult | null {
  return game.status === 'won' || game.status === 'lost' ? game.status : null
}

type ProgressRow = {
  id: string
  level: Level
  source: PuzzleSource
  seed: number | null
  saved_game: string
  gameType: GameType
}

const PROGRESS_COLUMNS = 'id, level, source, seed, saved_game, game AS gameType'

/**
 * A game that a new game replaces is abandoned when the player made a move (ADR-023).
 * A saved game that does not load leaves no entry: its time and mistakes are unknown.
 */
async function recordAbandoned(txn: SqlExecutor, row: ProgressRow, now: string, owner: string | null): Promise<void> {
  let game: AnyGame
  try {
    game = decodeGame(row.gameType, row.saved_game)
  } catch (error) {
    devWarn('storage', `The replaced game ${row.id} does not load, so it has no history entry: ${errorMessage(error)}`)
    return
  }
  if (!hasPlayed(game)) return
  await insertHistoryEntry(
    txn,
    {
      id: row.id,
      level: row.level,
      source: row.source,
      seed: row.seed,
      result: 'abandoned',
      playedMs: game.playedMs,
      mistakes: game.mistakes,
      hintsUsed: game.hintsUsed,
      finishedAt: now,
    },
    owner,
    { game: row.gameType, ...gridOf(game), maxRegionSize: maxRegionSizeOf(game) },
  )
}

/** `inOrder` is the write queue of the connection, shared with the other repositories. */
export function createSqlitePuzzleRepository(
  db: SqlDatabase,
  deps: StorageDeps,
  inOrder: WriteQueue,
): PuzzleRepository {
  return withPeek(
    {
      insert: (gameType, { id, level, source, seed, game }, owner) =>
        inOrder(async () => {
          const now = deps.now()
          await db.withExclusiveTransactionAsync(async (txn) => {
            const replaced = await txn.getFirstAsync<ProgressRow>(
              `SELECT ${PROGRESS_COLUMNS} FROM game_in_progress
              WHERE deleted_at IS NULL AND game = ? ORDER BY created_at DESC LIMIT 1`,
              [gameType],
            )
            if (replaced !== null) await recordAbandoned(txn, replaced, now, owner)
            await txn.runAsync(
              'UPDATE game_in_progress SET deleted_at = ?, updated_at = ? WHERE deleted_at IS NULL AND game = ?',
              [now, now, gameType],
            )
            await txn.runAsync(
              `INSERT INTO game_in_progress (id, level, source, seed, saved_game, created_at, updated_at, game)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [id, level, source, seed, encodeGame(game), now, now, gameType],
            )
          })
        }),

      current: (gameType) =>
        inOrder(async () => {
          const row = await db.getFirstAsync<ProgressRow>(
            `SELECT ${PROGRESS_COLUMNS} FROM game_in_progress
            WHERE deleted_at IS NULL AND game = ? ORDER BY created_at DESC LIMIT 1`,
            [gameType],
          )
          if (row === null) return null
          try {
            const game = decodeGame(gameType, row.saved_game)
            return { id: row.id, level: row.level, source: row.source, seed: row.seed, game } as AnyProgress
          } catch (error) {
            // Keep the row: a later app version can still load it. Only start() discards it.
            devWarn('storage', `The saved game ${row.id} does not load: ${errorMessage(error)}`)
            return null
          }
        }),

      save: (id, game, owner) =>
        inOrder(() =>
          db.withExclusiveTransactionAsync(async (txn) => {
            const row = await txn.getFirstAsync<Pick<ProgressRow, 'level' | 'source' | 'seed' | 'gameType'>>(
              'SELECT level, source, seed, game AS gameType FROM game_in_progress WHERE id = ? AND deleted_at IS NULL',
              [id],
            )
            if (row === null) return
            if (row.gameType !== gameTypeOf(game)) {
              throw new RangeError(`A ${gameTypeOf(game)} game cannot replace the ${row.gameType} game ${id}`)
            }
            const now = deps.now()
            const result = resultOf(game)
            await txn.runAsync(
              'UPDATE game_in_progress SET saved_game = ?, updated_at = ?, deleted_at = ? WHERE id = ?',
              [encodeGame(game), now, result === null ? null : now, id],
            )
            if (result !== null) {
              await insertHistoryEntry(
                txn,
                {
                  id,
                  level: row.level,
                  source: row.source,
                  seed: row.seed,
                  result,
                  playedMs: game.playedMs,
                  mistakes: game.mistakes,
                  hintsUsed: game.hintsUsed,
                  finishedAt: now,
                },
                owner,
                { game: row.gameType, ...gridOf(game), maxRegionSize: maxRegionSizeOf(game) },
              )
            }
          }),
        ),

      discard: (id) =>
        inOrder(async () => {
          const now = deps.now()
          await db.runAsync(
            'UPDATE game_in_progress SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
            [now, now, id],
          )
        }),
    },
    deps.newId,
  )
}
