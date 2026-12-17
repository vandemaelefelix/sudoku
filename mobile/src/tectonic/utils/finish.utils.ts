import { countsForBestTime, type TectonicSession } from '@sudoku/core'
import type { Level, PuzzleSource } from '@/storage'

/** bestBeforeMs is the best time of this level and size before this game, or null when there is none. */
export type FinishInfo = {
  readonly level: Level
  readonly source: PuzzleSource
  readonly bestBeforeMs: number | null
  /** The current streak in days, over both games. Null until it loads. */
  readonly streak: number | null
}

export type FinishResult = {
  newBest: boolean
  /** The best time to show: this game when it is a new best, else the earlier best. Null when there is none. */
  bestMs: number | null
}

/** TF-77, TF-53: a game with hints and a scanned game never set a best time. */
export function finishResult(
  board: Pick<TectonicSession, 'hintsUsed'>,
  playedMs: number,
  info: Pick<FinishInfo, 'source' | 'bestBeforeMs'>,
): FinishResult {
  const counts = countsForBestTime({ result: 'won', source: info.source, hintsUsed: board.hintsUsed })
  const newBest = counts && (info.bestBeforeMs === null || playedMs < info.bestBeforeMs)
  return { newBest, bestMs: newBest ? playedMs : info.bestBeforeMs }
}
