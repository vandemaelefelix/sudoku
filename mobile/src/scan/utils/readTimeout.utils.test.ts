import { READ_TIMED_OUT, withTimeout } from './readTimeout.utils'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

it('gives the value of a promise that settles in time, and stops the timer', async () => {
  await expect(withTimeout(Promise.resolve('read'), 1000)).resolves.toBe('read')
  expect(jest.getTimerCount()).toBe(0)
})

it('passes on a rejection in time', async () => {
  await expect(withTimeout(Promise.reject(new Error('boom')), 1000)).rejects.toThrow('boom')
  expect(jest.getTimerCount()).toBe(0)
})

it('rejects with READ_TIMED_OUT when the promise never settles', async () => {
  const result = withTimeout(new Promise(() => undefined), 1000)
  const caught = result.catch((error: unknown) => error)
  await jest.advanceTimersByTimeAsync(1000)
  expect(await caught).toBe(READ_TIMED_OUT)
})
