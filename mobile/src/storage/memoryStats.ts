import { computeStreak, countsForBestTime, LEVELS } from '@sudoku/core'
import type { LevelSummary, StatsFilter, StatsRepository } from './StatsRepository'
import type { GameType, HistoryRecord, Level, StorageDeps } from './storage.types'

function mean(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length
}

function counted(
  entries: readonly HistoryRecord[],
  game: GameType,
  { includeScanned, size }: StatsFilter,
): HistoryRecord[] {
  return entries.filter(
    (entry) =>
      entry.game === game &&
      (includeScanned || entry.source === 'generated') &&
      (size === undefined || (entry.rows === size.rows && entry.cols === size.cols)),
  )
}

function summarize(
  entries: readonly HistoryRecord[],
  game: GameType,
  level: Level | null,
  filter: StatsFilter,
): LevelSummary {
  const rows = counted(entries, game, filter).filter((entry) => level === null || entry.level === level)
  const won = rows.filter((entry) => entry.result === 'won')
  const finished = rows.filter((entry) => entry.result === 'won' || entry.result === 'lost')
  const times = won.filter(countsForBestTime).map((entry) => entry.playedMs)
  return {
    played: finished.length,
    won: won.length,
    lost: finished.length - won.length,
    abandoned: rows.filter((entry) => entry.result === 'abandoned').length,
    winRate: finished.length === 0 ? null : won.length / finished.length,
    bestMs: times.length === 0 ? null : Math.min(...times),
    averageMs: mean(times),
    flawlessWins: won.filter((entry) => entry.mistakes === 0 && entry.hintsUsed === 0).length,
    averageMistakes: mean(finished.map((entry) => entry.mistakes)),
    averageHints: mean(finished.map((entry) => entry.hintsUsed)),
  }
}

/** The in-memory fake of StatsRepository. `entries` gives the live records of one owner, newest first. It counts by the same rules as the SQL, and the contract test keeps both honest. */
export function createMemoryStatsRepository(
  entries: (owner: string | null) => readonly HistoryRecord[],
  deps: StorageDeps,
): StatsRepository {
  return {
    async summary(game, level, filter) {
      return summarize(entries(filter.owner), game, level, filter)
    },
    async byLevel(game, filter) {
      return Object.fromEntries(
        LEVELS.map((level) => [level, summarize(entries(filter.owner), game, level, filter)]),
      ) as Record<Level, LevelSummary>
    },
    async recentTimes(game, level, count, filter) {
      // The entries run newest first.
      const wins = counted(entries(filter.owner), game, filter).filter(
        (entry) => entry.level === level && entry.result === 'won',
      )
      return wins
        .slice(0, count)
        .reverse()
        .map((entry) => entry.playedMs)
    },
    async streak(timeZone, filter) {
      // The streak counts both games (TF-78).
      const wins = entries(filter.owner).filter(
        (entry) => entry.result === 'won' && (filter.includeScanned || entry.source === 'generated'),
      )
      return computeStreak(
        wins.map((entry) => entry.finishedAt),
        deps.now(),
        timeZone,
      )
    },
  }
}
