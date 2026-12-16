import type { TectonicSession } from '@sudoku/core'

/**
 * One write runs at a time. While it runs, only the newest game waits: a fast run of moves gives at most two writes,
 * and the last move always lands. A finished game does not wait. The returned function never waits and never throws.
 */
export function createSaveQueue(
  write: (game: TectonicSession) => Promise<void>,
  onFailed: (error: unknown) => void,
): (game: TectonicSession) => void {
  let running = false
  let waiting: TectonicSession | null = null
  const run = (game: TectonicSession) => {
    running = true
    write(game)
      .catch(onFailed)
      .finally(() => {
        running = false
        const next = waiting
        waiting = null
        if (next !== null) run(next)
      })
  }
  return (game) => {
    if (game.status !== 'playing') {
      // A won or lost game goes to the repository at once. A wait would let a later start record the game as abandoned (ADR-023).
      waiting = null
      write(game).catch(onFailed)
    } else if (running) waiting = game
    else run(game)
  }
}
