export type SaveReport<T> = {
  /** ms: the duration of the write, from the clock of the queue. */
  saved?(game: T, ms: number): void
  failed(error: unknown): void
}

/** The save function, and idle(), which resolves when the running write and a finished game are written. */
export type SaveQueue<T> = ((game: T) => void) & { idle(): Promise<void> }

/**
 * One write runs at a time. While it runs, only the newest game waits: a fast run of moves gives at most two writes,
 * and the last move always lands. A finished game does not wait for a newer move, but it follows the running write,
 * so the older game never lands after it. The returned function never waits and never throws.
 */
export function createSaveQueue<T extends { status: string }>(
  write: (game: T) => Promise<void>,
  report: SaveReport<T>,
  now: () => number = () => performance.now(),
): SaveQueue<T> {
  let running: Promise<void> | null = null
  let waiting: T | null = null

  const send = (game: T) => {
    const started = now()
    return write(game).then(
      () => report.saved?.(game, now() - started),
      (error: unknown) => report.failed(error),
    )
  }

  const run = (game: T) => {
    const done: Promise<void> = send(game).finally(() => {
      if (running === done) running = null
      const next = waiting
      waiting = null
      if (next !== null) run(next)
    })
    running = done
  }

  const save = (game: T) => {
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
      .then(() => send(game))
      .finally(() => {
        if (running === done) running = null
      })
    running = done
  }

  return Object.assign(save, { idle: async () => void (await running) })
}
