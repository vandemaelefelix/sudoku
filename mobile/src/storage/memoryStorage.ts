import { bestTimeKey, countsForBestTime, GAME_TYPES } from '@sudoku/core'
import type { BestTimes, HistoryRepository } from './HistoryRepository'
import { createMemoryStatsRepository } from './memoryStats'
import { createMemorySyncStateRepository, forgetMemoryOwnerState, writeMemoryCursor } from './SyncStateRepository'
import { adoptKey } from './syncStateSql'
import { readWaitingBatch } from './waitingBatch'
import { parseChanges } from './wireEntry'
import { withChangeNotice } from './changeNotice'
import { resultOf, type PuzzleRepository } from './PuzzleRepository'
import type { AnyProgress, StartInput } from './PuzzleRepository'
import type { GameStorage } from './gameStorage.types'
import { isCountedHistoryRecord, type HistoryShape } from './historySql'
import { decodeGame, encodeGame, gameTypeOf, gridOf, hasPlayed, maxRegionSizeOf } from './savedGameCodec'
import type {
  GameType,
  HistoryEntry,
  ProgressOf,
  HistoryRecord,
  Level,
  PuzzleSource,
  StorageDeps,
} from './storage.types'
import { sizeOf } from './storage.types'
import { devWarn, errorMessage } from '@/utils/log.utils'

type Progress = { id: string; level: Level; source: PuzzleSource; seed: number | null; saved: string }

/** A row of game_history. `seq` stands in for the rowid of SQLite, which breaks a tie in the order. */
type HistoryRow = {
  record: HistoryRecord
  owner: string | null
  pushedAt: string | null
  seq: number
}

function entryOf({
  createdAt: _createdAt,
  updatedAt: _updatedAt,
  deletedAt: _deletedAt,
  game: _game,
  rows: _rows,
  cols: _cols,
  maxRegionSize: _maxRegionSize,
  ...entry
}: HistoryRecord) {
  return entry
}

/** One millisecond after `iso`, as the SQL of the clear computes it. */
function nextMillisecond(iso: string): string {
  return new Date(Date.parse(iso) + 1).toISOString()
}

function isPending(row: HistoryRow): boolean {
  return row.pushedAt !== row.record.updatedAt
}

function countingDeps(): StorageDeps {
  let ids = 0
  let seconds = 0
  return {
    newId: () => `game-${++ids}`,
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, seconds++)).toISOString(),
  }
}

/** The in-memory fake of the game storage for Jest (ADR-012). It keeps the rules of the SQLite repositories. */
export function createMemoryStorage(deps: StorageDeps = countingDeps()): GameStorage {
  const progress: Record<GameType, Progress | null> = { sudoku: null, tectonic: null }
  const rows: HistoryRow[] = []
  // The table sync_state. The history shares it with the sync state, as the SQLite repositories do.
  const state = new Map<string, string>()

  const insert = (entry: HistoryEntry, owner: string | null, shape: HistoryShape) => {
    const at = entry.finishedAt
    rows.push({
      record: {
        ...entry,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        game: shape.game,
        rows: shape.rows,
        cols: shape.cols,
        maxRegionSize: shape.maxRegionSize,
      },
      owner,
      pushedAt: null,
      seq: rows.length,
    })
  }

  /** The live records of one owner, newest first. The stats read the game and the size from them. */
  const liveRecords = (owner: string | null): HistoryRecord[] =>
    rows
      .filter((row) => row.record.deletedAt === null && row.owner === owner)
      .sort((a, b) => b.record.finishedAt.localeCompare(a.record.finishedAt) || b.seq - a.seq)
      .map((row) => row.record)

  /** The live entries of one owner, newest first, as `list` gives them. */
  const visible = (owner: string | null): HistoryEntry[] => liveRecords(owner).map(entryOf)

  const unowned = () => rows.filter((row) => row.owner === null && row.record.deletedAt === null)

  /** A saved game that does not load gives null and stays, as in the SQL repository. */
  const load = (gameType: GameType): AnyProgress | null => {
    const stored = progress[gameType]
    if (stored === null) return null
    const { id, level, source, seed, saved } = stored
    try {
      return { id, level, source, seed, game: decodeGame(gameType, saved) } as AnyProgress
    } catch (error) {
      devWarn('storage', `The saved game ${id} does not load: ${errorMessage(error)}`)
      return null
    }
  }

  const puzzles: PuzzleRepository = {
    async start<T extends GameType>({ level, source, seed = null, gameType, game, owner }: StartInput<T>) {
      if (gameTypeOf(game) !== gameType) {
        throw new RangeError(`A ${gameTypeOf(game)} game cannot start as a ${gameType} game`)
      }
      if (resultOf(game) !== null) throw new RangeError(`A ${game.status} game cannot start`)
      const replaced = load(gameType)
      if (replaced !== null && hasPlayed(replaced.game)) {
        insert(
          {
            id: replaced.id,
            level: replaced.level,
            source: replaced.source,
            seed: replaced.seed,
            result: 'abandoned',
            playedMs: replaced.game.playedMs,
            mistakes: replaced.game.mistakes,
            hintsUsed: replaced.game.hintsUsed,
            finishedAt: deps.now(),
          },
          owner,
          { game: gameType, ...gridOf(replaced.game), maxRegionSize: maxRegionSizeOf(replaced.game) },
        )
      }
      const id = deps.newId()
      progress[gameType] = { id, level, source, seed, saved: encodeGame(game) }
      return { id, level, source, seed, game } as ProgressOf<T>
    },
    async current<T extends GameType>(gameType: T) {
      return load(gameType) as ProgressOf<T> | null
    },
    async save(id, game, owner) {
      const gameType = GAME_TYPES.find((type) => progress[type]?.id === id)
      const stored = gameType === undefined ? null : progress[gameType]
      if (gameType === undefined || stored === null || stored === undefined) return
      if (gameType !== gameTypeOf(game)) {
        throw new RangeError(`A ${gameTypeOf(game)} game cannot replace the ${gameType} game ${id}`)
      }
      const result = resultOf(game)
      if (result === null) {
        progress[gameType] = { ...stored, saved: encodeGame(game) }
        return
      }
      insert(
        {
          id,
          level: stored.level,
          source: stored.source,
          seed: stored.seed,
          result,
          playedMs: game.playedMs,
          mistakes: game.mistakes,
          hintsUsed: game.hintsUsed,
          finishedAt: deps.now(),
        },
        owner,
        { game: gameType, ...gridOf(game), maxRegionSize: maxRegionSizeOf(game) },
      )
      progress[gameType] = null
    },
    async discard(id) {
      for (const gameType of GAME_TYPES) {
        if (progress[gameType]?.id === id) progress[gameType] = null
      }
    },
    peek: <T extends GameType>(gameType: T) => load(gameType) as ProgressOf<T> | null,
  }

  const history: HistoryRepository = {
    async clear(owner, scope) {
      const now = deps.now()
      for (const row of rows) {
        if (row.record.deletedAt !== null || row.owner !== owner) continue
        if (scope !== 'all' && row.record.game !== scope) continue
        const next = nextMillisecond(row.record.updatedAt)
        row.record = { ...row.record, deletedAt: now, updatedAt: now > next ? now : next }
      }
    },
    nextBatch: (owner) =>
      readWaitingBatch(async (limit) =>
        rows
          .filter((row) => row.owner === owner && isPending(row))
          .sort((a, b) => a.record.updatedAt.localeCompare(b.record.updatedAt) || a.seq - b.seq)
          .slice(0, limit)
          .map((row) => row.record),
      ),
    async hasWaiting(owner) {
      return rows.some((row) => row.owner === owner && isPending(row))
    },
    async applySyncPage({ owner, sent, acceptedIds, changes, cursor }) {
      const accepted = new Set(acceptedIds)
      const pushed = sent.filter(({ id }) => accepted.has(id))
      const { records, dropped } = parseChanges(changes)
      if (dropped > 0) devWarn('sync', `${dropped} downloaded entries break the sync contract and were dropped`)
      for (const row of rows) {
        const marked = pushed.some(({ id, updatedAt }) => id === row.record.id && updatedAt === row.record.updatedAt)
        if (marked) row.pushedAt = row.record.updatedAt
      }
      let changed = false
      for (const record of records) {
        const row = rows.find((candidate) => candidate.record.id === record.id)
        if (row === undefined) {
          rows.push({ record, owner, pushedAt: record.updatedAt, seq: rows.length })
          changed = true
        } else if (row.owner === owner && record.updatedAt >= row.record.updatedAt) {
          if (record.updatedAt > row.record.updatedAt) {
            row.record = record
            changed = true
          }
          row.pushedAt = record.updatedAt
        }
      }
      writeMemoryCursor(state, owner, cursor)
      return { changed, pushAgain: pushed.length > 0 && rows.some((row) => row.owner === owner && isPending(row)) }
    },
    async adoptable(owner) {
      return state.has(adoptKey(owner)) ? 0 : unowned().length
    },
    async answerAdopt(owner, accepted) {
      const adopted = accepted ? unowned() : []
      for (const row of adopted) row.owner = owner
      state.set(adoptKey(owner), '1')
      return adopted.length
    },
    async deleteOwner(owner) {
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (rows[index]?.owner === owner) rows.splice(index, 1)
      }
      forgetMemoryOwnerState(state, owner)
    },
    async list(owner) {
      return visible(owner)
    },
    async bestTimes(key, owner) {
      const { rows: rowCount, cols } = sizeOf(key)
      const best: BestTimes = {}
      for (const record of liveRecords(owner)) {
        const time = best[record.level]
        const wanted = bestTimeKey({ game: key.game, level: record.level, rows: rowCount, cols })
        if (
          bestTimeKey(record) === wanted &&
          countsForBestTime(record) &&
          isCountedHistoryRecord(record) &&
          (time === undefined || record.playedMs < time)
        ) {
          best[record.level] = record.playedMs
        }
      }
      return best
    },
  }

  return withChangeNotice({
    puzzles,
    history,
    stats: createMemoryStatsRepository(liveRecords, deps),
    sync: createMemorySyncStateRepository(state),
  })
}
