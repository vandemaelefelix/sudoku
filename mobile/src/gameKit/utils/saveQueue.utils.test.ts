import { sampleSession } from '@/tectonic/sample.testkit'
import { createSaveQueue } from './saveQueue.utils'

const game = sampleSession()
const noop = (): void => undefined
const moved = (mistakes: number) => ({ ...game, mistakes })
const turns = async () => {
  // oxlint-disable-next-line no-await-in-loop -- each turn must wait for the one before.
  for (let turn = 0; turn < 6; turn++) await Promise.resolve()
}

it('keeps only the newest game while a write runs', async () => {
  const done: (() => void)[] = []
  const write = jest.fn(() => new Promise<void>((resolve) => done.push(resolve)))
  const save = createSaveQueue(write, { failed: jest.fn() })
  save(moved(0))
  save(moved(1))
  save(moved(2))
  expect(write).toHaveBeenCalledTimes(1)
  done[0]!()
  await turns()
  expect(write).toHaveBeenCalledTimes(2)
  expect(write).toHaveBeenLastCalledWith(moved(2))
})

it('writes a lost game after a slow write that runs, and drops the waiting game', async () => {
  const order: number[] = []
  const done: (() => void)[] = []
  const write = jest.fn((saved: { mistakes: number; status: string }) => {
    order.push(saved.mistakes)
    return saved.mistakes === 0 ? new Promise<void>((resolve) => done.push(resolve)) : Promise.resolve()
  })
  const save = createSaveQueue(write, { failed: jest.fn() })
  save(moved(0))
  save(moved(1))
  save({ ...moved(3), status: 'lost' })
  await turns()
  expect(order).toEqual([0])
  done[0]!()
  await turns()
  expect(order).toEqual([0, 3])
})

it('reports saved duration and failures', async () => {
  const saved = jest.fn()
  const failed = jest.fn()
  let tick = 10
  createSaveQueue(
    () => Promise.resolve(),
    { saved, failed },
    () => (tick += 5),
  )({ ...game, status: 'won' })
  await turns()
  expect(saved).toHaveBeenCalledWith({ ...game, status: 'won' }, 5)

  const error = new Error('disk full')
  createSaveQueue(() => Promise.reject(error), { failed })({ ...game, status: 'lost' })
  await turns()
  expect(failed).toHaveBeenCalledWith(error)
})

it('idle waits for the write of a finished game', async () => {
  let finish = noop
  const write = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)))
  const save = createSaveQueue(write, { failed: jest.fn() })
  save({ ...game, status: 'won' })
  await turns()
  let idle = false
  void save.idle().then(() => (idle = true))
  await turns()
  expect(idle).toBe(false)
  finish()
  await turns()
  expect(idle).toBe(true)
})
