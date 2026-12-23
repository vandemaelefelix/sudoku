import { countsForBestTime, formatClock, MAX_MISTAKES, type TectonicSession } from '@sudoku/core'
import { LEVEL_LABELS } from '@/constants/level.constants'
import type { FinishView } from '@/gameKit/utils/finish.utils'
import { DATE_FORMAT, NO_BEST } from '@/gameKit/constants/finish.constants'
import type { Formatter } from '@/i18n/utils/intl.utils'
import type { Level, PuzzleSource } from '@/storage'

/** bestBeforeMs is the best time of this level and size before this game, or null when there is none. */
export type FinishInfo = {
  readonly level: Level
  readonly source: PuzzleSource
  readonly seed?: number | null
  readonly bestBeforeMs: number | null
  /** False for custom Tectonic games, which do not count for best times (ADR-036). */
  readonly isPreset?: boolean
  /** The current streak in days, over both games. Null until it loads. */
  readonly streak: number | null
}

export type FinishResult = {
  newBest: boolean
  /** The best time to show: this game when it is a new best, else the earlier best. Null when there is none. */
  bestMs: number | null
}

/** TF-77, TF-53: a game with hints, a scanned game and a custom game never set a best time. */
export function finishResult(
  board: Pick<TectonicSession, 'hintsUsed'>,
  playedMs: number,
  info: Pick<FinishInfo, 'source' | 'bestBeforeMs' | 'isPreset'>,
): FinishResult {
  const counts =
    info.isPreset !== false && countsForBestTime({ result: 'won', source: info.source, hintsUsed: board.hintsUsed })
  const newBest = counts && (info.bestBeforeMs === null || playedMs < info.bestBeforeMs)
  return { newBest, bestMs: newBest ? playedMs : info.bestBeforeMs }
}

function formatPuzzleNumber(seed: number): string {
  return String(seed).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

function sourceText(intl: Formatter, info: Pick<FinishInfo, 'source' | 'seed'>): string {
  if (info.source === 'scanned') return intl.formatMessage({ id: 'finish.scanned' })
  return info.seed == null
    ? intl.formatMessage({ id: 'finish.generated' })
    : intl.formatMessage({ id: 'finish.puzzle' }, { number: formatPuzzleNumber(info.seed) })
}

export function finishView(
  intl: Formatter,
  board: TectonicSession,
  playedMs: number,
  info: FinishInfo,
  finishedAt: Date,
): FinishView {
  const { newBest, bestMs } = finishResult(board, playedMs, info)
  const title = intl.formatMessage(
    { id: 'finish.title' },
    { level: intl.formatMessage({ id: LEVEL_LABELS[info.level] }) },
  )
  const time = formatClock(playedMs)
  const best = bestMs === null ? NO_BEST : formatClock(bestMs)
  const source = sourceText(intl, info)
  const date = intl.formatDate(finishedAt, DATE_FORMAT)
  const label = [
    title,
    ...(newBest ? [intl.formatMessage({ id: 'finish.newBest' })] : []),
    intl.formatMessage({ id: 'game.time' }, { time }),
    intl.formatMessage({ id: 'tectonic.finish.size' }, { rows: board.layout.rows, cols: board.layout.cols }),
    intl.formatMessage({ id: 'game.mistakesOf' }, { count: board.mistakes, max: MAX_MISTAKES }),
    intl.formatMessage({ id: 'finish.hints' }, { count: board.hintsUsed }),
    intl.formatMessage({ id: 'finish.best' }, { best }),
    ...(info.streak !== null ? [intl.formatMessage({ id: 'tectonic.finish.streak' }, { count: info.streak })] : []),
    source,
    date,
  ].join('. ')
  return {
    title,
    newBest,
    time,
    mistakes: `${board.mistakes}/${MAX_MISTAKES}`,
    hints: String(board.hintsUsed),
    best,
    source,
    fromPaper: info.source === 'scanned',
    date,
    label,
  }
}
