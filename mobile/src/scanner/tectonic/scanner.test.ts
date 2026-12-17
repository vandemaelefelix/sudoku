import type { Photo } from 'react-native-vision-camera'
import { loadDigitModel } from './digits/model'
import { scanBoard } from './scan'

jest.mock('./cv/fastOpencv', () => ({ fastOpencv: {} }))
jest.mock('./digits/model', () => ({ loadDigitModel: jest.fn() }))
jest.mock('./scan', () => ({ scanBoard: jest.fn() }))
jest.mock('react-native-worklets', () => ({
  createWorkletRuntime: jest.fn(() => ({ name: 'tectonic-scanner' })),
  runOnRuntimeAsync: jest.fn(async (_runtime: unknown, worklet: (...args: unknown[]) => unknown, ...args: unknown[]) =>
    worklet(...args),
  ),
}))

const raw = { buffer: new Uint8Array(2 * 2 * 4).buffer, width: 2, height: 2, pixelFormat: 'RGBA' }
function image(width = 4000, height = 3000) {
  const small = { width: 2, height: 2, resize: jest.fn(), toRawPixelData: () => raw, dispose: jest.fn() }
  return { width, height, resize: jest.fn(() => small), dispose: jest.fn(), small }
}

function fresh() {
  let module: typeof import('./scanner') | undefined
  jest.isolateModules(() => {
    module = require('./scanner')
  })
  return module!
}

beforeEach(() => {
  jest.mocked(loadDigitModel).mockResolvedValue({
    model: {},
    manifest: { outputs: { digit: 0, kind: 1 } },
  } as unknown as Awaited<ReturnType<typeof loadDigitModel>>)
})

it('reads a still image at the capped size and disposes the resized copy', async () => {
  const module = fresh()
  const result = { ok: true, confidence: 0.9 }
  jest.mocked(scanBoard).mockReturnValue(result as never)
  const source = image()
  const scanner = await module.createTectonicScanner()
  expect(await scanner.scanStill(source as never)).toBe(result)
  expect(source.resize).toHaveBeenCalledWith(2000, 1500)
  expect(source.small.dispose).toHaveBeenCalled()
  expect(source.dispose).not.toHaveBeenCalled()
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

it('gives the locked quad to the scan in pixels of the resized image', async () => {
  const module = fresh()
  jest.mocked(scanBoard).mockReturnValue({ ok: true } as never)
  const source = image()
  const photo = { toImage: () => source } as unknown as Photo
  const quad = [
    { x: 0.25, y: 0.5 },
    { x: 0.75, y: 0.5 },
    { x: 0.75, y: 1 },
    { x: 0.25, y: 1 },
  ] as never
  await (await module.createTectonicScanner()).scanPhoto(photo, quad)
  // The resized copy is 2 x 2 px in this test.
  expect(jest.mocked(scanBoard).mock.calls.at(-1)![4]).toMatchObject({
    hint: [
      { x: 0.5, y: 1 },
      { x: 1.5, y: 1 },
      { x: 1.5, y: 2 },
      { x: 0.5, y: 2 },
    ],
  })
})
