import type { Photo } from 'react-native-vision-camera'
import { fastOpencv } from './cv/fastOpencv'
import { loadDigitModel } from './digits/model'
import { scanBoard } from './scan'

jest.mock('./cv/fastOpencv', () => ({
  fastOpencv: {
    toRgb: jest.fn((img: { width: number; height: number }) => ({
      data: new Uint8Array(img.width * img.height * 3),
      width: img.width,
      height: img.height,
      channels: 3,
    })),
  },
}))
jest.mock('./digits/model', () => ({ loadDigitModel: jest.fn() }))
jest.mock('./scan', () => ({ ...jest.requireActual('./scan'), scanBoard: jest.fn() }))
jest.mock('react-native-worklets', () => ({
  createWorkletRuntime: jest.fn(() => ({ name: 'tectonic-scanner' })),
  runOnRuntimeAsync: jest.fn(async (_runtime: unknown, worklet: (...args: unknown[]) => unknown, ...args: unknown[]) =>
    worklet(...args),
  ),
}))

function pixels(width: number, height: number, pixelFormat = 'RGBA') {
  return { buffer: new Uint8Array(width * height * 4).buffer, width, height, pixelFormat }
}

/** A photo of width x height px. The resized copy has the size that `small` says (the upright size). */
function image(width = 4000, height = 3000, small = { width: 2, height: 2 }, pixelFormat = 'RGBA') {
  const resized = {
    ...small,
    resize: jest.fn(),
    toRawPixelData: () => pixels(small.width, small.height, pixelFormat),
    dispose: jest.fn(),
  }
  return { width, height, resize: jest.fn(() => resized), dispose: jest.fn(), small: resized }
}

const quadOf = (x0: number, y0: number, x1: number, y1: number) =>
  [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ] as never

const good = { ok: true, confidence: 0.9, quad: [], corners: null, timings: [['lattice', 5]] }

function fresh() {
  let module: typeof import('./scanner') | undefined
  jest.isolateModules(() => {
    module = require('./scanner')
  })
  return module!
}

function lastCall() {
  const call = jest.mocked(scanBoard).mock.calls.at(-1)!
  return { image: call[1], options: call[4]! }
}

beforeEach(() => {
  jest.mocked(scanBoard).mockReset()
  jest.mocked(fastOpencv.toRgb).mockClear()
  jest.mocked(loadDigitModel).mockResolvedValue({
    model: {},
    manifest: { outputs: { digit: 0, kind: 1 } },
  } as unknown as Awaited<ReturnType<typeof loadDigitModel>>)
})

it('reads a still image at the capped size and disposes the resized copy', async () => {
  const module = fresh()
  jest.mocked(scanBoard).mockReturnValue(good as never)
  const source = image()
  const scanner = await module.createTectonicScanner()
  expect(await scanner.scanStill(source as never)).toMatchObject({ ok: true, confidence: 0.9 })
  expect(source.resize).toHaveBeenCalledWith(2000, 1500)
  expect(source.small.dispose).toHaveBeenCalled()
  expect(source.dispose).not.toHaveBeenCalled()
})

it('converts the pixels in OpenCV, not in a JS loop, and times the stages', async () => {
  const module = fresh()
  jest.mocked(scanBoard).mockReturnValue(good as never)
  const result = await (await module.createTectonicScanner()).scanStill(image(4000, 3000, undefined, 'BGRA') as never)
  expect(fastOpencv.toRgb).toHaveBeenCalledWith(expect.objectContaining({ channels: 4 }), 'bgra')
  expect(result.timings.map(([stage]) => stage)).toEqual(['resize', 'rgb', 'lattice'])
})

it('disposes the image of a photo and gives a failed result when the scan throws', async () => {
  const module = fresh()
  jest.mocked(scanBoard).mockImplementation(() => {
    throw new Error('boom')
  })
  const source = image()
  const photo = { toImage: () => source } as unknown as Photo
  const scanner = await module.createTectonicScanner()
  const result = await scanner.scanPhoto(photo)
  expect(result).toMatchObject({ ok: false, reason: 'boom', walls: null })
  expect(source.dispose).toHaveBeenCalled()
})

it('sets the budget, the flat size and, for a photo from the camera only, the attempt cap', async () => {
  const module = fresh()
  jest.mocked(scanBoard).mockReturnValue(good as never)
  const scanner = await module.createTectonicScanner()
  await scanner.scanPhoto({ toImage: () => image() } as unknown as Photo)
  expect(lastCall().options).toMatchObject({
    budgetMs: module.BUDGET_MS,
    settings: { flatLongSide: module.FLAT_LONG_SIDE },
    maxAttempts: module.LIVE_ATTEMPTS,
  })
  await scanner.scanStill(image() as never)
  expect(lastCall().options.maxAttempts).toBeUndefined()
})

describe('the locked outline', () => {
  it('gives the quad to the scan in pixels of the resized image', async () => {
    const module = fresh()
    jest.mocked(scanBoard).mockReturnValue(good as never)
    const photo = { toImage: () => image(4000, 3000, { width: 100, height: 200 }) } as unknown as Photo
    await (await module.createTectonicScanner()).scanPhoto(photo, quadOf(0.25, 0.5, 0.75, 1))
    // The outline covers x 25 to 75 and y 100 to 200. The crop grows by 15 % of 50 and 100 px: x 17 to 83, y 85 to 200.
    const { options, image: read } = lastCall()
    expect(options.hint).toEqual([
      { x: 8, y: 15 },
      { x: 58, y: 15 },
      { x: 58, y: 115 },
      { x: 8, y: 115 },
    ])
    expect(read).toMatchObject({ width: 66, height: 115 })
  })

  it('maps the quad of a rotated photo by the upright size, not by the sensor size', async () => {
    const module = fresh()
    jest.mocked(scanBoard).mockReturnValue(good as never)
    // The sensor image is 4000 x 3000. The photo was taken upright, so the resized copy is 150 x 200.
    const photo = { toImage: () => image(4000, 3000, { width: 150, height: 200 }) } as unknown as Photo
    await (await module.createTectonicScanner()).scanPhoto(photo, quadOf(0.1, 0.1, 0.9, 0.9))
    const { options } = lastCall()
    // A crop of the whole photo is no gain: the quad keeps its place in the upright pixels.
    expect(options.hint?.[0]).toEqual({ x: 15, y: 20 })
    expect(options.hint?.[2]).toEqual({ x: 135, y: 180 })
  })

  it('reads the whole photo for a quad that is not plausible', async () => {
    const module = fresh()
    jest.mocked(scanBoard).mockReturnValue(good as never)
    const photo = { toImage: () => image(4000, 3000, { width: 100, height: 200 }) } as unknown as Photo
    await (await module.createTectonicScanner()).scanPhoto(photo, quadOf(2, 2, 3, 3))
    expect(lastCall().image).toMatchObject({ width: 100, height: 200 })
  })

  it('reads the whole photo again, without the quad, when the crop does not read well', async () => {
    const module = fresh()
    jest.mocked(scanBoard).mockReturnValueOnce({ ok: false, confidence: 0.1, timings: [] } as never)
    jest.mocked(scanBoard).mockReturnValueOnce({ ok: true, confidence: 0.7, timings: [] } as never)
    const photo = { toImage: () => image(4000, 3000, { width: 100, height: 200 }) } as unknown as Photo
    const result = await (await module.createTectonicScanner()).scanPhoto(photo, quadOf(0.25, 0.5, 0.75, 1))
    expect(scanBoard).toHaveBeenCalledTimes(2)
    expect(lastCall().image).toMatchObject({ width: 100, height: 200 })
    expect(lastCall().options.hint).toBeUndefined()
    expect(result).toMatchObject({ ok: true, confidence: 0.7 })
  })

  it('keeps the crop read when the whole photo reads worse', async () => {
    const module = fresh()
    jest.mocked(scanBoard).mockReturnValueOnce({ ok: false, confidence: 0.3, timings: [] } as never)
    jest.mocked(scanBoard).mockReturnValueOnce({ ok: false, confidence: 0.1, timings: [] } as never)
    const photo = { toImage: () => image(4000, 3000, { width: 100, height: 200 }) } as unknown as Photo
    const result = await (await module.createTectonicScanner()).scanPhoto(photo, quadOf(0.25, 0.5, 0.75, 1))
    expect(result).toMatchObject({ ok: false, confidence: 0.3 })
  })

  it('offsets cropped quad and corners back to upright photo coordinates', async () => {
    const module = fresh()
    // Crop origin for quadOf(0.25, 0.5, 0.75, 1) on 100 x 200 is x=17, y=85.
    jest.mocked(scanBoard).mockReturnValueOnce({
      ok: true,
      confidence: 0.9,
      quad: [{ x: 8, y: 15 }],
      corners: [{ x: 10, y: 20 }],
      timings: [],
    } as never)
    const photo = { toImage: () => image(4000, 3000, { width: 100, height: 200 }) } as unknown as Photo
    const result = await (await module.createTectonicScanner()).scanPhoto(photo, quadOf(0.25, 0.5, 0.75, 1))
    expect(result).toMatchObject({
      ok: true,
      quad: [{ x: 25, y: 100 }],
      corners: [{ x: 27, y: 105 }],
    })
  })

  it('adds fallback rawToRgb time to the rgb timing', async () => {
    const module = fresh()
    let now = 1000
    const spy = jest.spyOn(Date, 'now').mockImplementation(() => now)
    jest.mocked(fastOpencv.toRgb).mockImplementation((img: { width: number; height: number }) => {
      now += 25
      return { data: new Uint8Array(img.width * img.height * 3), width: img.width, height: img.height, channels: 3 }
    })
    jest.mocked(scanBoard).mockReturnValueOnce({ ok: false, confidence: 0.1, timings: [] } as never)
    jest
      .mocked(scanBoard)
      .mockReturnValueOnce({ ok: true, confidence: 0.7, quad: [], corners: null, timings: [] } as never)
    try {
      const photo = { toImage: () => image(4000, 3000, { width: 100, height: 200 }) } as unknown as Photo
      const result = await (await module.createTectonicScanner()).scanPhoto(photo, quadOf(0.25, 0.5, 0.75, 1))
      expect(result.timings).toContainEqual(['rgb', 50])
    } finally {
      spy.mockRestore()
    }
  })
})
