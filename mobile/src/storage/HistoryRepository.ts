import { devWarn, errorMessage } from '@/utils/log.utils'
import {
  CLEAR_SQL,
  COUNTED_GAME_SQL,
  countUnowned,
  ENTRY_COLUMNS,
  hasWaiting,
  MARK_PUSHED_SQL,
  recordParams,
  SAME_CHANGE_SQL,
  UPSERT_SQL,
  WAITING_WHERE,
} from './historySql'
import type { SqlDatabase, SqlExecutor } from './sql.types'
import type {
  GameResult,
  GameType,
  GameKey,
  ClearScope,
  HistoryEntry,
  HistoryRecord,
  Level,
  PuzzleSource,
  StorageDeps,
} from './storage.types'
import { sizeOf } from './storage.types'
import { adoptKey, forgetOwnerState, readState, writeCursor, writeState } from './syncStateSql'
import { readWaitingBatch } from './waitingBatch'
import { parseChanges } from './wireEntry'
import type { WriteQueue } from './writeQueue'

/** The shortest time played of a won generated game without hints, per level (ADR-012). A level without such a game is missing. */
export type BestTimes = Partial<Record<Level, number>>

/**
 * Finished and lost games (ADR-012). A game reaches the history through PuzzleRepository.save.
 * Every entry has an owner: the Clerk user ID, or null for a game finished while signed out (ADR-028).
 * Each method sees only the entries of the owner it gets.
 */
export type HistoryRepository = {
  /** Newest first. */
  list(owner: string | null): Promise<HistoryEntry[]>
  /** The best time of each level of one game and one grid size (ADR-023, amendment 2026-12-15). */
  bestTimes(key: GameKey, owner: string | null): Promise<BestTimes>
  /**
   * Removes every entry of the owner, of one game or of all games, from the list and the stats. The streak has no game
   * of its own (TF-78): it keeps the days with a win in the other game. The rows stay as soft deletes (ADR-012),
   * and the game in progress stays. The development variant offers it to reset the stats while testing.
   * Each removed entry gets a newer updatedAt, so it goes back on the waiting list (ADR-028).
   */
  clear(owner: string | null, scope: ClearScope): Promise<void>
  /**
   * One batch for the next request (ADR-028): the entries of the owner that the server does not hold yet, where
   * pushed_at is null or differs from updated_at. It is the waiting list. Deleted entries are on it. The oldest change
   * comes first. At most MAX_ENTRIES_PER_SYNC entries, all valid for the sync contract. An entry that breaks the
   * contract stays on the list and never leaves in a batch. The read goes past up to 1000 of them.
   */
  nextBatch(owner: string): Promise<HistoryRecord[]>
  /** True when the waiting list of the owner holds an entry, valid or not. */
  hasWaiting(owner: string): Promise<boolean>
  /**
   * Applies one answer of the server in one transaction (ADR-028): it marks the pushed entries, writes the downloaded
   * entries and saves the cursor. All three happen, or none. The cursor moves only with its page.
   * - Pushed: only the entries of `sent` that `acceptedIds` names, and only where the row still has the sent
   *   updatedAt. So an entry that changes during the request stays on the waiting list, and a repeated page
   *   changes nothing.
   * - Downloaded: an entry is written only when its id is new, or when its updatedAt is newer and the row has the
   *   same owner. A written entry is off the waiting list. An entry with an equal updatedAt changes only pushed_at,
   *   so it is off the waiting list too. A deleted entry is written too, so an older copy cannot bring it back.
   * - A downloaded entry that breaks the sync contract or a CHECK of the database is dropped and logged. It never
   *   blocks the cursor. Any other failure rejects and writes nothing.
   */
  applySyncPage(page: SyncPageInput): Promise<SyncPageResult>
  /**
   * The count of live entries without an owner that the adopt prompt can offer to `owner` (ADR-028, decision 3).
   * It is 0 after the owner answered the prompt, with yes or no.
   */
  adoptable(owner: string): Promise<number>
  /**
   * Remembers the answer of `owner` to the adopt prompt, and on yes gives every live entry without an owner to
   * `owner`, in one transaction. Returns the count adopted. Deleted entries keep no owner, so they never sync.
   */
  answerAdopt(owner: string, accepted: boolean): Promise<number>
  /**
   * Deletes everything of the owner for good, in one transaction (ADR-028, decision 3): every history row, live or
   * deleted, and the sync state of the owner (the time of the last run, the answer to the adopt prompt and the cursor
   * when it is the cursor of this owner). The server deleted the account, so nothing of it may stay.
   * It is the only hard delete of the history.
   */
  deleteOwner(owner: string): Promise<void>
}

/** The answer of the server to one request, with the batch that the request sent. */
export type SyncPageInput = {
  owner: string
  /** The entries that the request sent, as the app read them from `nextBatch`. */
  sent: readonly Pick<HistoryRecord, 'id' | 'updatedAt'>[]
  acceptedIds: readonly string[]
  /** The downloaded entries as the server sent them. The repository checks each one. */
  changes: readonly unknown[]
  /** The opaque cursor that goes with this page (ADR-028). */
  cursor: string
}

export type SyncPageResult = {
  /** True when the page wrote a downloaded entry that was new or newer. An echo of a pushed entry is no change. */
  changed: boolean
  /** True when the page took at least one pushed entry and the waiting list still holds entries. Another push can help. */
  pushAgain: boolean
}

type HistoryRow = {
  id: string
  level: Level
  source: PuzzleSource
  seed: number | null
  result: GameResult
  played_ms: number
  mistakes: number
  hints_used: number
  finished_at: string
}

type RecordRow = HistoryRow & {
  created_at: string
  updated_at: string
  deleted_at: string | null
  game: GameType
  rows: number
  cols: number
  max_region_size: number | null
}

function entryOf(row: HistoryRow): HistoryEntry {
  return {
    id: row.id,
    level: row.level,
    source: row.source,
    seed: row.seed,
    result: row.result,
    playedMs: row.played_ms,
    mistakes: row.mistakes,
    hintsUsed: row.hints_used,
    finishedAt: row.finished_at,
  }
}

// SQLite aborts only the statement that breaks a CHECK. The transaction stays open, so the page can drop the entry
// and go on (ADR-028). expo-sqlite gives no error code, so the text is the only sign.
const isConstraintError = (error: unknown) => /constraint/i.test(errorMessage(error))

/** Writes the downloaded entries in order. Returns true when one was new or newer. Call inside the transaction of the page. */
async function writeDownloaded(txn: SqlExecutor, records: readonly HistoryRecord[], owner: string): Promise<boolean> {
  let changed = false
  for (const record of records) {
    try {
      // oxlint-disable-next-line no-await-in-loop -- two copies of one id in a batch must apply in order.
      const { changes: written } = await txn.runAsync(UPSERT_SQL, recordParams(record, owner))
      if (written > 0) changed = true
    } catch (error) {
      if (!isConstraintError(error)) throw error
      devWarn('sync', 'The database refused one downloaded entry, so it was dropped')
      continue
    }
    // oxlint-disable-next-line no-await-in-loop -- this runs after the upsert of the same id.
    await txn.runAsync(SAME_CHANGE_SQL, [record.id, record.updatedAt, owner])
  }
  return changed
}

/** `inOrder` is the write queue of the connection, shared with the other repositories. Reads skip it. */
export function createSqliteHistoryRepository(
  db: SqlDatabase,
  deps: StorageDeps,
  inOrder: WriteQueue,
): HistoryRepository {
  const readWaiting = async (owner: string, limit: number) => {
    const rows = await db.getAllAsync<RecordRow>(
      `SELECT ${ENTRY_COLUMNS}, created_at, updated_at, deleted_at, game, rows, cols, max_region_size FROM game_history
        WHERE ${WAITING_WHERE} ORDER BY updated_at ASC, rowid ASC LIMIT ?`,
      [owner, limit],
    )
    return rows.map((row) => ({
      ...entryOf(row),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
      game: row.game,
      rows: row.rows,
      cols: row.cols,
      maxRegionSize: row.max_region_size,
    }))
  }
  return {
    clear: (owner, scope) =>
      inOrder(async () => {
        const now = deps.now()
        await db.runAsync(CLEAR_SQL, [now, now, owner, scope, scope])
      }),
    async list(owner) {
      const rows = await db.getAllAsync<HistoryRow>(
        `SELECT ${ENTRY_COLUMNS} FROM game_history
          WHERE deleted_at IS NULL AND owner_id IS ? ORDER BY finished_at DESC, rowid DESC`,
        [owner],
      )
      return rows.map(entryOf)
    },
    async bestTimes(key, owner) {
      const { rows: rowCount, cols } = sizeOf(key)
      // The WHERE clause is countsForBestTime in SQL (ADR-023). The contract suite keeps both equal.
      const rows = await db.getAllAsync<{ level: Level; best: number }>(
        `SELECT level, MIN(played_ms) AS best FROM game_history
          WHERE result = 'won' AND hints_used = 0 AND source = 'generated' AND deleted_at IS NULL AND owner_id IS ?
            AND game = ? AND rows = ? AND cols = ? AND ${COUNTED_GAME_SQL}
          GROUP BY level`,
        [owner, key.game, rowCount, cols],
      )
      const best: BestTimes = {}
      for (const row of rows) best[row.level] = row.best
      return best
    },
    nextBatch: (owner) => readWaitingBatch((limit) => readWaiting(owner, limit)),
    hasWaiting: (owner) => hasWaiting(db, owner),
    applySyncPage({ owner, sent, acceptedIds, changes, cursor }) {
      const accepted = new Set(acceptedIds)
      const pushed = sent.filter(({ id }) => accepted.has(id)).map(({ id, updatedAt }) => [id, updatedAt])
      const { records, dropped } = parseChanges(changes)
      if (dropped > 0) devWarn('sync', `${dropped} downloaded entries break the sync contract and were dropped`)
      return inOrder(async () => {
        let changed = false
        let pushAgain = false
        await db.withExclusiveTransactionAsync(async (txn) => {
          if (pushed.length > 0) await txn.runAsync(MARK_PUSHED_SQL, [JSON.stringify(pushed)])
          if (await writeDownloaded(txn, records, owner)) changed = true
          await writeCursor(txn, owner, cursor)
          pushAgain = pushed.length > 0 && (await hasWaiting(txn, owner))
        })
        return { changed, pushAgain }
      })
    },
    async adoptable(owner) {
      if ((await readState(db, adoptKey(owner))) !== null) return 0
      return countUnowned(db)
    },
    answerAdopt: (owner, accepted) =>
      inOrder(async () => {
        let adopted = 0
        await db.withExclusiveTransactionAsync(async (txn) => {
          if (accepted) {
            const result = await txn.runAsync(
              'UPDATE game_history SET owner_id = ? WHERE owner_id IS NULL AND deleted_at IS NULL',
              [owner],
            )
            adopted = result.changes
          }
          await writeState(txn, adoptKey(owner), '1')
        })
        return adopted
      }),
    deleteOwner: (owner) =>
      inOrder(() =>
        db.withExclusiveTransactionAsync(async (txn) => {
          await txn.runAsync('DELETE FROM game_history WHERE owner_id = ?', [owner])
          await forgetOwnerState(txn, owner)
        }),
      ),
  }
}
