import { toSavedGame, type Game } from '@sudoku/core'
import { useSaveQueue as useSharedSaveQueue } from '@/gameKit/hooks/useSaveQueue'
import { SLOW_SAVE_MS } from '@/sudoku/constants/saveQueue.constants'
import { devLog } from '@/utils/log.utils'

function logSave(game: Game, ms: number) {
  if (!__DEV__) return
  // The size is measured only in a development build: it costs one more JSON pass.
  const bytes = JSON.stringify(toSavedGame(game)).length
  const slow = ms > SLOW_SAVE_MS ? ' (slow)' : ''
  devLog('storage', `saved in ${ms.toFixed(1)} ms, ${bytes} bytes${slow}`)
}

/**
 * The save queue of the game with this id, or null while there is no game. PuzzleRepository.save also moves a
 * won or lost game to the history (ADR-012).
 */
export function useSaveQueue(id: string | undefined) {
  return useSharedSaveQueue<Game>(id, logSave)
}
