import type { TectonicSession } from '@sudoku/core'

/**
 * One write runs at a time. While it runs, only the newest game waits: a fast run of moves gives at most two writes,
 * and the last move always lands. A finished game does not wait for a newer move, but it follows the running write,
 * so the older game never lands after it. The returned function never waits and never throws.
 */
/** The save function, and idle(), which resolves when the running write and a finished game are written. */
export type SaveQueue = ((game: TectonicSession) => void) & { idle(): Promise<void> }

export function createSaveQueue(
  write: (game: TectonicSession) => Promise<void>,
  onFailed: (error: unknown) => void,
): SaveQueue {
  let running: Promise<void> | null = null
  let waiting: TectonicSession | null = null
  const run = (game: TectonicSession) => {
    const done: Promise<void> = write(game)
      .catch(onFailed)
      .finally(() => {
        if (running === done) running = null
        const next = waiting
        waiting = null
        if (next !== null) run(next)
      })
    running = done
  }
  const save = (game: TectonicSession) => {
    if (game.status === 'playing') {
      if (running === null) run(game)
      else waiting = game
      return
    }
    // A won or lost game goes to the repository at once, behind the write that runs. A wait for idle would let a later
    // start record the game as abandoned (ADR-023).
    waiting = null
    const after = running ?? Promise.resolve()
    const done: Promise<void> = after
      .then(() => write(game))
      .catch(onFailed)
      .finally(() => {
        if (running === done) running = null
      })
    running = done
  }
  return Object.assign(save, { idle: async () => void (await running) })
}
