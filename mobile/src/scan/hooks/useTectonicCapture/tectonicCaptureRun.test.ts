import type { Photo } from 'react-native-vision-camera'
import { createTectonicScanner, type TectonicBoardScan } from '@/scanner'
import { photoToSkImage } from '@/scan/utils/photoImage.utils'
import { READ_TIMEOUT_MS } from '@/scan/constants/tectonicRead.constants'
import type { Quad } from '@/utils/geometry.utils'
import type { Change } from '@/scan/hooks/useCaptureSession/captureAttempt'
import { READ_TIMED_OUT_REASON, runTectonicCapture } from './tectonicCaptureRun'

jest.mock('@/scanner', () => ({ ...jest.requireActual('@/scanner'), createTectonicScanner: jest.fn() }))
jest.mock('@/scan/utils/photoImage.utils', () => ({ photoToSkImage: jest.fn() }))

const quad: Quad = [
  { x: 0.2, y: 0.2 },
  { x: 0.8, y: 0.2 },
  { x: 0.8, y: 0.8 },
  { x: 0.2, y: 0.8 },
]
const ok = { ok: true, confidence: 0.9 } as unknown as TectonicBoardScan
const scanPhoto = jest.fn()
const dispose = jest.fn()
const image = { dispose: jest.fn() }

function run(options: { current?: () => boolean; photo?: Promise<Photo>; quad?: Quad | null; aspect?: number } = {}) {
  const changes: Change<TectonicBoardScan>[] = []
  const kept: unknown[] = []
  const photo =
    options.photo ?? Promise.resolve({ width: 1080, height: 1920, orientation: 'up', dispose } as unknown as Photo)
  const done = runTectonicCapture(
    {
      current: options.current ?? (() => true),
      change: (c) => changes.push(c as never),
      keepImage: (i) => kept.push(i),
    },
    () => photo,
    options.quad === undefined ? quad : options.quad,
    options.aspect ?? 9 / 16,
  )
  return { changes, kept, done }
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createTectonicScanner).mockResolvedValue({ scanPhoto, scanStill: jest.fn() })
  jest.mocked(photoToSkImage).mockResolvedValue(image as never)
  scanPhoto.mockResolvedValue(ok)
})

it('takes the photo, then scans it with the locked quad and converts it, and disposes the photo', async () => {
  const { changes, kept, done } = run()
  await done
  expect(scanPhoto).toHaveBeenCalledWith(expect.objectContaining({ width: 1080 }), quad)
  expect(changes).toEqual(
    expect.arrayContaining([
      { type: 'image', image },
      { type: 'result', result: ok },
    ]),
  )
  expect(kept).toEqual([image])
  expect(dispose).toHaveBeenCalledTimes(1)
})

it('takes the photo before it asks for the scanner', async () => {
  let take: ((photo: Photo) => void) | undefined
  const { done } = run({ photo: new Promise((resolve) => (take = resolve)) })
  await Promise.resolve()
  expect(createTectonicScanner).not.toHaveBeenCalled()
  take?.({ width: 1080, height: 1920, orientation: 'up', dispose } as unknown as Photo)
  await done
  expect(createTectonicScanner).toHaveBeenCalled()
})

it('drops the quad when the photo has another field of view than the frames', async () => {
  const photo = Promise.resolve({ width: 1920, height: 1080, orientation: 'up', dispose } as unknown as Photo)
  const { changes, done } = run({ photo })
  await done
  expect(scanPhoto.mock.calls[0]![1]).toBeNull()
  expect(changes).toContainEqual({ type: 'dropQuad' })
})

it('settles a failed result when the photo fails, with no image', async () => {
  const { changes, done } = run({ photo: Promise.reject(new Error('no camera')) })
  await done
  expect(changes).toContainEqual({ type: 'imageFailed' })
  expect(changes).toContainEqual({
    type: 'result',
    result: expect.objectContaining({ ok: false, reason: 'no camera' }),
  })
})

it('settles a failed result when the scanner throws, and still disposes the photo', async () => {
  scanPhoto.mockRejectedValue(new Error('boom'))
  const { changes, done } = run()
  await done
  expect(changes).toContainEqual({ type: 'result', result: expect.objectContaining({ ok: false, reason: 'boom' }) })
  expect(dispose).toHaveBeenCalledTimes(1)
})

it('keeps the transition on the cross-fade when the photo does not convert', async () => {
  jest.mocked(photoToSkImage).mockRejectedValue(new Error('no skia'))
  const { changes, done } = run()
  await done
  expect(changes).toContainEqual({ type: 'imageFailed' })
  expect(changes).toContainEqual({ type: 'result', result: ok })
})

it('changes nothing for an attempt that is no longer current, and disposes the image it made', async () => {
  const { changes, kept, done } = run({ current: () => false })
  await done
  expect(changes).toEqual([])
  expect(kept).toEqual([])
  expect(image.dispose).toHaveBeenCalled()
})

describe('a scan that never settles', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('settles a timeout failure', async () => {
    scanPhoto.mockReturnValue(new Promise(() => undefined))
    const { changes, done } = run()
    await jest.advanceTimersByTimeAsync(READ_TIMEOUT_MS)
    await done
    expect(changes).toContainEqual({
      type: 'result',
      result: expect.objectContaining({ ok: false, reason: READ_TIMED_OUT_REASON }),
    })
  })
})
