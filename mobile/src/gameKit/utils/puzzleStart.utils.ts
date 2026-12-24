import type { GameType } from '@sudoku/core'
import type { PuzzleRepository } from '@/storage'
import { devWarn, errorMessage } from '@/utils/log.utils'

type StartRunnerDeps<TGame extends GameType> = {
  puzzles: PuzzleRepository
  gameType: TGame
  confirmReplace(game: GameType): Promise<boolean>
  onReplaceConfirmed?: () => void
}

/**
 * Runs one puzzle start at a time: checks for a live game when ask is true,
 * invokes opened() once the repository knows the game, and logs failures.
 */
export function createStartRunner<TGame extends GameType>({
  puzzles,
  gameType,
  confirmReplace,
  onReplaceConfirmed,
}: StartRunnerDeps<TGame>) {
  let busy = false

  return async function run<TProgress>(
    start: () => Promise<TProgress>,
    {
      ask,
      opened,
      beforeStart,
      onFailed,
      wanted = () => true,
    }: {
      ask: boolean
      opened?: (() => void) | undefined
      beforeStart?: (() => Promise<void>) | undefined
      onFailed?: ((error: unknown) => void) | undefined
      /** False after beforeStart means that nobody waits for the game: no start, no opened and no onFailed. */
      wanted?: (() => boolean) | undefined
    },
  ): Promise<TProgress | null> {
    if (busy) return null
    busy = true
    try {
      if (ask) {
        // peek() follows the last read, so the tap waits for no read.
        const known = puzzles.peek(gameType)
        const current = known === undefined ? await puzzles.current(gameType) : known
        if (current !== null) {
          if (!(await confirmReplace(gameType))) return null
          onReplaceConfirmed?.()
        }
      }
      if (beforeStart !== undefined) await beforeStart()
      if (!wanted()) return null
      const starting = start()
      try {
        opened?.()
      } catch (error) {
        // The game did start. A failed navigation is not a failed start.
        devWarn('navigation', `The game screen does not open: ${errorMessage(error)}`)
      }
      return await starting
    } catch (error) {
      devWarn('storage', `The game does not start: ${errorMessage(error)}`)
      if (wanted()) onFailed?.(error)
      return null
    } finally {
      busy = false
    }
  }
}
