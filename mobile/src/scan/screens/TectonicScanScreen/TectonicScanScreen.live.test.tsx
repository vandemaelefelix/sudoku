import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useRouter } from 'expo-router'
import { useAnimatedReaction } from 'react-native-reanimated'
import { usePhotoOutput } from 'react-native-vision-camera'
import { EffectCanvas } from '@/scan/effects/components/EffectCanvas'
import { createTectonicScanner } from '@/scanner'
import type { Quad } from '@/utils/geometry.utils'
import { TectonicScanScreen } from './TectonicScanScreen'

let mockWaiting = { value: false, get: () => false }

jest.mock('@/scan/hooks/useTransitionClock', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react')
  return {
    // The clock steps on the UI thread, which Jest does not run. This one ends the transition as soon as the results gate opens.
    useTransitionClock: ({ gates, onEnd }: { gates: { results: boolean }; onEnd: () => void }) => {
      useEffect(() => {
        if (gates.results) onEnd()
      }, [gates.results, onEnd])
      return {
        clock: { get: () => 0 },
        waiting: mockWaiting,
        captureFrame: { get: () => null },
        stepClock: () => undefined,
      }
    },
  }
})
jest.mock('expo-router', () => ({ useRouter: jest.fn() }))
jest.mock('@/scanner', () => ({ ...jest.requireActual('@/scanner'), createTectonicScanner: jest.fn() }))
jest.mock('@/scan/effects/components/EffectCanvas', () => ({ EffectCanvas: jest.fn(() => null) }))

const quad: Quad = [
  { x: 0.2, y: 0.2 },
  { x: 0.8, y: 0.2 },
  { x: 0.8, y: 0.8 },
  { x: 0.2, y: 0.8 },
]
let photoShape = { width: 1080, height: 1920, orientation: 'up' }

jest.mock('@/scan/hooks/useFrameTracking', () => ({
  useFrameTracking: jest.fn(() => ({
    frameOutput: { id: 'frame-output' },
    detection: { get: () => ({ aspect: 9 / 16 }) },
    outline: { get: () => null },
    frameQuad: {
      get: () => [
        { x: 0.2, y: 0.2 },
        { x: 0.8, y: 0.2 },
        { x: 0.8, y: 0.8 },
        { x: 0.2, y: 0.8 },
      ],
    },
  })),
}))

const scanPhoto = jest.fn()
const dispose = jest.fn()

function session() {
  return jest.mocked(EffectCanvas).mock.calls.at(-1)![0].session
}

beforeEach(() => {
  jest.clearAllMocks()
  mockWaiting = { value: false, get: () => false }
  photoShape = { width: 1080, height: 1920, orientation: 'up' }
  jest.mocked(useRouter).mockReturnValue({ replace: jest.fn(), dismissTo: jest.fn() } as never)
  jest
    .mocked(usePhotoOutput)
    .mockReturnValue({ capturePhoto: jest.fn(async () => ({ dispose, ...photoShape })) } as never)
  jest.mocked(createTectonicScanner).mockResolvedValue({
    scanPhoto,
    scanStill: jest.fn(),
  })
  scanPhoto.mockResolvedValue({
    ok: false,
    reason: 'no puzzle grid found in the photo',
    walls: null,
    attempts: [],
    timings: [],
  })
})

it('gives the overlay the 5 x 5 lattice until the live estimate has a size', () => {
  render(<TectonicScanScreen />)
  expect(jest.mocked(EffectCanvas).mock.calls.at(-1)![0].lattice).toEqual({ rows: 5, cols: 5, box: 0 })
})

it('starts the read from the auto lock-on with the locked quad', async () => {
  render(<TectonicScanScreen />)
  act(() => session().startCapture(quad, 'auto'))
  await waitFor(() => expect(scanPhoto).toHaveBeenCalledTimes(1))
  expect(scanPhoto.mock.calls[0]![1]).toEqual(quad)
})

it('reads the whole photo when the photo has another field of view than the frames', async () => {
  photoShape = { width: 1920, height: 1080, orientation: 'up' }
  render(<TectonicScanScreen />)
  act(() => session().startCapture(quad, 'auto'))
  await waitFor(() => expect(scanPhoto).toHaveBeenCalledTimes(1))
  expect(scanPhoto.mock.calls[0]![1]).toBeNull()
})

it('starts one read when the lock-on and the shutter come together, and a retry arms the lock-on again', async () => {
  render(<TectonicScanScreen />)
  act(() => session().startCapture(quad, 'auto'))
  act(() => session().startCapture(quad, 'shutter'))
  expect(await screen.findByTestId('tectonic-scan-failure')).toBeTruthy()
  expect(scanPhoto).toHaveBeenCalledTimes(1)
  fireEvent.press(screen.getByTestId('tectonic-scan-retry'))
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await waitFor(() => expect(scanPhoto).toHaveBeenCalledTimes(2))
  expect(scanPhoto.mock.calls[1]![1]).toEqual(quad)
})

it('keeps EffectCanvas mounted when waiting flips true so the clock keeps running until the read ends', async () => {
  let finish: ((value: unknown) => void) | undefined
  scanPhoto.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
  render(<TectonicScanScreen />)
  const callsBefore = jest.mocked(EffectCanvas).mock.calls.length
  act(() => session().startCapture(quad, 'auto'))
  const [, react] = jest.mocked(useAnimatedReaction).mock.calls.find((call) => call[0]() === false) as unknown as [
    () => boolean,
    (next: boolean, prev: boolean) => void,
  ]
  act(() => {
    mockWaiting.value = true
    react(true, false)
  })
  expect(await screen.findByTestId('tectonic-scan-busy')).toBeTruthy()
  // EffectCanvas stays mounted across the slow re-render instead of unmounting.
  expect(jest.mocked(EffectCanvas).mock.calls.length).toBeGreaterThan(callsBefore)
  await act(async () =>
    finish?.({
      ok: true,
      board: { rows: 1, cols: 2, edges: [], uncertain: [] },
      confidence: 0.9,
      quad: [],
      corners: null,
      attempts: [],
      warnings: [],
      timings: [],
    }),
  )
  await waitFor(() => expect(jest.mocked(useRouter)().replace).toHaveBeenCalledWith('/tectonic/correct'))
})
