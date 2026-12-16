import { sampleSession } from '@/tectonic/sample.testkit'
import { createSaveQueue } from './saveQueue.utils'

const game = sampleSession()
const moved = (mistakes: number) => ({ ...game, mistakes })

it('keeps only the newest game while a write runs', async () => {
  const done: (() => void)[] = []
  const write = jest.fn(() => new Promise<void>((resolve) => done.push(resolve)))
  const save = createSaveQueue(write, jest.fn())
  save(moved(0))
  save(moved(1))
  save(moved(2))
  expect(write).toHaveBeenCalledTimes(1)
  done[0]!()
  await Promise.resolve()
  await Promise.resolve()
  expect(write).toHaveBeenCalledTimes(2)
  expect(write).toHaveBeenLastCalledWith(moved(2))
})

it('writes a finished game at once and reports a failure', async () => {
  const failed = jest.fn()
  const error = new Error('disk full')
  const save = createSaveQueue(() => Promise.reject(error), failed)
  save({ ...game, status: 'lost' })
  await Promise.resolve()
  await Promise.resolve()
  expect(failed).toHaveBeenCalledWith(error)
})
