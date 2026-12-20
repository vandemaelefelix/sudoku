/** The reason of a read that ran out of time. The caller compares by identity. */
export const READ_TIMED_OUT = new Error('the read took too long')

/**
 * The promise, or a rejection with READ_TIMED_OUT after ms. The worklet of a late read keeps running: only the wait ends, so a
 * scan can never keep the screen busy for ever.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(READ_TIMED_OUT), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}
