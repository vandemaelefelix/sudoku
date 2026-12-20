import { TECTONIC_SIZES, type GameType } from '@sudoku/core'
import { SUDOKU, type GameKey, type StatsFilter, type StatsRepository } from '@/storage'
import { deviceTimeZone } from '@/utils/timeZone.utils'

/** What the stats card of the home screen shows. */
export type HomeStats = { winRate: number | null; played: number; streak: number }

const TECTONIC_KEYS: readonly GameKey[] = TECTONIC_SIZES.map((size) => ({
  game: 'tectonic',
  size: { rows: size.rows, cols: size.cols },
}))

/** The streak is shared by both games (TF-78). The Tectonic numbers add up all sizes. */
export async function loadHomeStats(
  stats: StatsRepository,
  filter: StatsFilter,
  game: GameType = 'sudoku',
): Promise<HomeStats> {
  const keys = game === 'sudoku' ? [SUDOKU] : TECTONIC_KEYS
  const [summaries, streak] = await Promise.all([
    Promise.all(keys.map((key) => stats.summary(key, null, filter))),
    stats.streak(deviceTimeZone(), filter),
  ])
  const played = summaries.reduce((sum, summary) => sum + summary.played, 0)
  const won = summaries.reduce((sum, summary) => sum + summary.won, 0)
  return { winRate: played === 0 ? null : won / played, played, streak: streak.current }
}
