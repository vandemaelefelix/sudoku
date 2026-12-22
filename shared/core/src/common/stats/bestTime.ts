import type { GameType } from '../gameType'

/** The facts of one finished game that decide whether it counts for the best time. */
export type CountedGameFacts = {
  readonly result: 'won' | 'lost' | 'abandoned'
  readonly source: 'generated' | 'scanned'
  readonly hintsUsed: number
}

/**
 * The one rule for the best time and the average time (ADR-012, amendment): a won generated game without hints counts.
 * A scanned game never counts, because its level is an estimate (ADR-011). The SQL in `HistoryRepository` and
 * `StatsRepository` repeats this rule for speed (ADR-023), and the repository contract suite checks it against this function.
 */
export function countsForBestTime(game: CountedGameFacts): boolean {
  return game.result === 'won' && game.source === 'generated' && game.hintsUsed === 0
}

/** The key of one best time: the game, the level and the grid size (ADR-023, amendment 2026-12-15). Two sizes of Tectonic never share a best time. */
export type BestTimeKeyFacts = {
  readonly game: GameType
  readonly level: string
  readonly rows: number
  readonly cols: number
}

/** The SQL repeats this key as `game`, `level`, `rows` and `cols` (ADR-023). */
export function bestTimeKey({ game, level, rows, cols }: BestTimeKeyFacts): string {
  return `${game}:${level}:${rows}x${cols}`
}
