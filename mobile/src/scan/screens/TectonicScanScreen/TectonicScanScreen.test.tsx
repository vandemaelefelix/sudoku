import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { AppState, Platform } from 'react-native'
import { deletePickedImage, stillPhoto } from '@/scan/photoFile'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera'
import { createTectonicScanner, TECTONIC_NO_GRID } from '@/scanner'
import { READ_TIMEOUT_MS } from '@/scan/constants/tectonicRead.constants'
import { useScanShare } from '@/scanShare/hooks/useScanShare'
import { cobalt } from '@/theme/themes/cobalt'
import { TectonicScanScreen } from './TectonicScanScreen'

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
        resultsAt: { get: () => -1 },
        shimmer: { get: () => ({ level: 0, phase: 0 }), value: { level: 0, phase: 0 } },
        captureFrame: { get: () => null },
        stepClock: () => undefined,
      }
    },
  }
})
jest.mock('expo-router', () => ({ useRouter: jest.fn() }))
jest.mock('@/tectonic/hooks/useScanPlay', () => ({ useScanPlay: () => jest.fn() }))
jest.mock('@/scanner', () => ({
  ...jest.requireActual('@/scanner'),
  createTectonicScanner: jest.fn(),
}))
jest.mock('@/scan/utils/photoImage.utils', () => ({ photoToSkImage: jest.fn(async () => ({ dispose: jest.fn() })) }))
jest.mock('@/scanShare/hooks/useScanShare', () => ({
  useScanShare: jest.fn(() => ({ enqueueScan: jest.fn(), discardPhoto: jest.fn() })),
}))
jest.mock('@/scan/photoFile', () => ({
  stillPhoto: jest.fn(() => ({ toImageAsync: async () => ({ dispose: jest.fn() }) })),
  deletePickedImage: jest.fn(),
}))

// The board mounts under the transition, and its edge targets one tick later. The results gate
// opens then, and the mocked clock ends the transition.
async function layOutBoard() {
  await screen.findByTestId('tectonic-correct-edge-0')
}

const replace = jest.fn()
const dismissTo = jest.fn()
const scanPhoto = jest.fn()
const scanStill = jest.fn()
const photo = { dispose: jest.fn() }

const board = {
  rows: 1,
  cols: 2,
  edges: [{ r: 0, c: 0, down: false, thick: true, confidence: 1 }],
  uncertain: [],
  givens: [1, 0],
  entries: [0, 0],
  check: [],
}
const ok = { ok: true, board, confidence: 0.9, quad: [], corners: null, attempts: [], warnings: [], timings: [] }
const failure = (reason: string, walls: unknown = null) => ({
  ok: false,
  reason,
  walls,
  confidence: 0,
  attempts: [],
  warnings: [],
  timings: [],
})

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(useRouter).mockReturnValue({ replace, dismissTo } as unknown as ReturnType<typeof useRouter>)
  jest.mocked(usePhotoOutput).mockReturnValue({ capturePhoto: jest.fn(async () => photo) } as never)
  jest.mocked(createTectonicScanner).mockResolvedValue({ scanPhoto, scanStill })
})

// Plain error: Jest formats a mounted HostComponent's React 19 _fiber tree for >1 s, blocking the event loop past waitFor's timeout.
async function reviewReached() {
  await waitFor(() => {
    if (screen.queryByTestId('transition-canvas') !== null) {
      throw new Error('transition-canvas is still mounted')
    }
  })
}

it('shows the correction on the grid in place, in memory, and never touches the upload', async () => {
  const fetchSpy = jest.spyOn(globalThis, 'fetch')
  scanPhoto.mockResolvedValue(ok)
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await layOutBoard()
  await reviewReached()
  expect(screen.getByTestId('tectonic-correct-screen')).toBeTruthy()
  expect(replace).not.toHaveBeenCalled()
  expect(photo.dispose).toHaveBeenCalled()
  expect(jest.mocked(useScanShare)).not.toHaveBeenCalled()
  expect(fetchSpy).not.toHaveBeenCalled()
})

it('shows the zoom controls only while the camera is live', async () => {
  scanPhoto.mockReturnValue(new Promise(() => undefined))
  render(<TectonicScanScreen />)
  expect(screen.getByTestId('camera-touch')).toBeTruthy()
  expect(screen.getByTestId('zoom-bar')).toBeTruthy()
  await act(async () => fireEvent.press(screen.getByTestId('tectonic-scan-shutter')))
  expect(screen.queryByTestId('camera-touch')).toBeNull()
  expect(screen.queryByTestId('zoom-bar')).toBeNull()
})

it('shows the reason and a retry for a page without a grid, and the camera comes back', async () => {
  scanPhoto.mockResolvedValue(failure(TECTONIC_NO_GRID))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  expect(await screen.findByTestId('tectonic-scan-failure')).toBeTruthy()
  expect(screen.getByText(/shows no grid/)).toBeTruthy()
  expect(replace).not.toHaveBeenCalled()
  fireEvent.press(screen.getByTestId('tectonic-scan-retry'))
  expect(screen.getByTestId('tectonic-scan-shutter')).toBeTruthy()
})

it('shows the status bar of the theme on the failure page', async () => {
  scanPhoto.mockResolvedValue(failure(TECTONIC_NO_GRID))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await screen.findByTestId('tectonic-scan-failure')
  expect(screen.UNSAFE_getByType(StatusBar).props.style).toBe(cobalt.statusBar)
})

it('starts a new scan with Retake on the correction of a scan', async () => {
  scanPhoto.mockResolvedValue(ok)
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await layOutBoard()
  await reviewReached()
  fireEvent.press(screen.getByTestId('retake'))
  expect(screen.getByTestId('tectonic-scan-shutter')).toBeTruthy()
  expect(screen.queryByTestId('tectonic-correct-screen')).toBeNull()
  expect(dismissTo).not.toHaveBeenCalled()
})

it('starts a new scan with Retake on a fix by hand', async () => {
  scanPhoto.mockResolvedValue(failure(TECTONIC_NO_GRID))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  fireEvent.press(await screen.findByTestId('tectonic-scan-fix'))
  fireEvent.press(screen.getByTestId('retake'))
  expect(screen.getByTestId('tectonic-scan-shutter')).toBeTruthy()
  expect(dismissTo).not.toHaveBeenCalled()
})

it('offers the measured walls of a failed scan for a fix by hand', async () => {
  scanPhoto.mockResolvedValue(failure('a region has more than 9 cells', board))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  fireEvent.press(await screen.findByTestId('tectonic-scan-fix'))
  expect(screen.getByTestId('tectonic-correct-screen')).toBeTruthy()
  expect(screen.getByTestId('tectonic-cell-1')).toBeTruthy()
  expect(screen.queryByTestId('tectonic-cell-2')).toBeNull()
})

it('shows the failure when the scanner throws', async () => {
  scanPhoto.mockRejectedValue(new Error('no model'))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  expect(await screen.findByTestId('tectonic-scan-failure')).toBeTruthy()
})

it('reads an image from the photo library with the same transition, and no busy view', async () => {
  jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///cache/picked.jpg' }],
  } as never)
  let finish: ((value: unknown) => void) | undefined
  scanStill.mockReturnValue(new Promise((resolve) => (finish = resolve)))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('scan-library'))
  expect(await screen.findByTestId('transition-canvas')).toBeTruthy()
  expect(screen.queryByTestId('tectonic-scan-busy')).toBeNull()
  await act(async () => finish?.(ok))
  await layOutBoard()
  expect(screen.getByTestId('tectonic-correct-screen')).toBeTruthy()
  expect(scanPhoto).not.toHaveBeenCalled()
  expect(deletePickedImage).toHaveBeenCalledWith('file:///cache/picked.jpg')
})

it('deletes the picked image when it does not load', async () => {
  jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///cache/broken.jpg' }],
  } as never)
  jest.mocked(stillPhoto).mockReturnValueOnce({
    toImageAsync: async () => {
      throw new Error('no image')
    },
  } as never)
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('scan-library'))
  expect(await screen.findByTestId('tectonic-scan-failure')).toBeTruthy()
  expect(deletePickedImage).toHaveBeenCalledWith('file:///cache/broken.jpg')
})

it('shows the hint and lowers the exposure on Android only', () => {
  const os = Platform.OS
  const device = jest.mocked(useCameraDevice)
  const previous = device.getMockImplementation()!
  device.mockImplementation(() => ({ ...previous('back'), minExposureBias: -4 }) as never)
  const view = render(<TectonicScanScreen />)
  expect(screen.getByTestId('tectonic-scan-hint')).toBeTruthy()
  expect(screen.getByTestId('camera').props.exposure).toBe(0)
  view.unmount()
  Platform.OS = 'android'
  render(<TectonicScanScreen />)
  expect(screen.getByTestId('camera').props.exposure).toBe(-1.5)
  Platform.OS = os
  device.mockImplementation(previous)
})

it('shows nothing when the player leaves during the read', async () => {
  let finish: ((value: unknown) => void) | undefined
  scanPhoto.mockReturnValue(new Promise((resolve) => (finish = resolve)))
  const view = render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await waitFor(() => expect(scanPhoto).toHaveBeenCalled())
  view.unmount()
  await act(async () => finish?.(ok))
  expect(replace).not.toHaveBeenCalled()
})

it('offers a blank board when the scan found no walls', async () => {
  scanPhoto.mockResolvedValue(failure(TECTONIC_NO_GRID))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  fireEvent.press(await screen.findByTestId('tectonic-scan-fix'))
  expect(screen.getByTestId('tectonic-cell-55')).toBeTruthy()
  expect(screen.queryByTestId('tectonic-cell-56')).toBeNull()
})

describe('a read that never settles', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('ends with a timeout failure that offers retry and a fix by hand, and a late result changes nothing', async () => {
    let late: ((value: unknown) => void) | undefined
    scanPhoto.mockReturnValueOnce(new Promise((resolve) => (late = resolve)))
    render(<TectonicScanScreen />)
    fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
    await act(async () => {
      await jest.advanceTimersByTimeAsync(READ_TIMEOUT_MS)
    })
    expect(screen.getByTestId('tectonic-scan-failure')).toBeTruthy()
    expect(screen.getByText(/took too long/)).toBeTruthy()
    expect(screen.getByTestId('tectonic-scan-fix')).toBeTruthy()
    await act(async () => late?.(ok))
    expect(screen.getByTestId('tectonic-scan-failure')).toBeTruthy()
    expect(screen.queryByTestId('tectonic-correct-screen')).toBeNull()
    // Retry works: a new read can start.
    fireEvent.press(screen.getByTestId('tectonic-scan-retry'))
    scanPhoto.mockResolvedValueOnce(ok)
    fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0)
    })
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByTestId('tectonic-correct-screen')).toBeTruthy()
  })

  it('ends with a timeout failure when the model never loads', async () => {
    jest.mocked(createTectonicScanner).mockReturnValueOnce(new Promise(() => undefined))
    render(<TectonicScanScreen />)
    fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
    await act(async () => {
      await jest.advanceTimersByTimeAsync(READ_TIMEOUT_MS)
    })
    expect(screen.getByTestId('tectonic-scan-failure')).toBeTruthy()
  })
})

it('plays the transition while the read runs, hides the shutter, and shows the correction on the grid when it ends', async () => {
  let finish: ((value: unknown) => void) | undefined
  scanPhoto.mockReturnValue(new Promise((resolve) => (finish = resolve)))
  render(<TectonicScanScreen />)
  expect(screen.queryByTestId('transition-canvas')).toBeNull()
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  expect(await screen.findByTestId('transition-canvas')).toBeTruthy()
  expect(screen.queryByTestId('tectonic-scan-shutter')).toBeNull()
  // The header and the empty board place show while the read runs. No spinner shows.
  expect(screen.getByTestId('tectonic-correct-shell')).toBeTruthy()
  expect(screen.queryByTestId('tectonic-scan-busy')).toBeNull()
  await act(async () => finish?.(ok))
  await layOutBoard()
  await reviewReached()
  expect(screen.queryByTestId('tectonic-correct-shell')).toBeNull()
  expect(screen.getByTestId('tectonic-correct-screen')).toBeTruthy()
})

it('ends the transition once the board has mounted', async () => {
  scanPhoto.mockResolvedValue(ok)
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await layOutBoard()
  await reviewReached()
  expect(screen.getByTestId('tectonic-correct-screen')).toBeTruthy()
})

it('logs the stages of the read', async () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => undefined)
  scanPhoto.mockResolvedValue({
    ...ok,
    attempts: [['locked outline', 1]],
    timings: [
      ['rgb', 40],
      ['lattice', 900],
    ],
  })
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await waitFor(() => expect(log.mock.calls.length).toBeGreaterThan(0))
  const lines = log.mock.calls.map((call) => String(call[0]))
  log.mockRestore()
  expect(
    lines.some(
      (line) =>
        line.includes('[scan]') && line.includes('rgb 40 ms, lattice 900 ms') && line.includes('locked outline'),
    ),
  ).toBe(true)
})

describe('the camera and the photo', () => {
  beforeEach(() => {
    Object.assign(AppState, { currentState: 'active' })
  })

  it('loads the scanner when the screen opens', () => {
    render(<TectonicScanScreen />)
    expect(createTectonicScanner).toHaveBeenCalled()
  })

  it('keeps the camera on until the photo exists, then turns it off during the read', async () => {
    let take: ((value: unknown) => void) | undefined
    jest.mocked(usePhotoOutput).mockReturnValue({
      capturePhoto: jest.fn(() => new Promise((resolve) => (take = resolve))),
    } as never)
    scanPhoto.mockReturnValue(new Promise(() => undefined))
    render(<TectonicScanScreen />)
    expect(screen.getByTestId('camera').props.isActive).toBe(true)
    fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
    expect(screen.getByTestId('camera').props.isActive).toBe(true)
    await act(async () => take?.(photo))
    await waitFor(() => expect(screen.getByTestId('camera').props.isActive).toBe(false))
  })

  it('takes the photo before it asks for the scanner', async () => {
    const capture = jest.fn(() => new Promise(() => undefined))
    jest.mocked(usePhotoOutput).mockReturnValue({ capturePhoto: capture } as never)
    render(<TectonicScanScreen />)
    jest.mocked(createTectonicScanner).mockClear()
    fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
    await waitFor(() => expect(capture).toHaveBeenCalled())
    expect(createTectonicScanner).not.toHaveBeenCalled()
  })

  it('turns the camera on again after a retry', async () => {
    scanPhoto.mockResolvedValue(failure(TECTONIC_NO_GRID))
    render(<TectonicScanScreen />)
    fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
    fireEvent.press(await screen.findByTestId('tectonic-scan-retry'))
    expect(screen.getByTestId('camera').props.isActive).toBe(true)
  })
})

it('runs the transition for a library import even when camera permission is denied', async () => {
  const permission = jest.mocked(useCameraPermission)
  const previous = permission.getMockImplementation()
  permission.mockReturnValue({
    hasPermission: false,
    canRequestPermission: false,
    requestPermission: jest.fn(async () => false),
  } as never)
  try {
    let finish: ((value: unknown) => void) | undefined
    scanStill.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
    jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///cache/denied-pick.jpg' }],
    } as never)
    render(<TectonicScanScreen />)
    fireEvent.press(screen.getByTestId('choose-image'))
    expect(await screen.findByTestId('transition-canvas')).toBeTruthy()
    await act(async () => finish?.(ok))
    await layOutBoard()
    expect(screen.getByTestId('tectonic-correct-screen')).toBeTruthy()
  } finally {
    if (previous) permission.mockImplementation(previous)
    else permission.mockRestore()
  }
})

it('deletes the picked image when a live capture already claimed the session', async () => {
  let resolvePick: ((value: unknown) => void) | undefined
  jest.mocked(launchImageLibraryAsync).mockReturnValueOnce(
    new Promise((resolve) => {
      resolvePick = resolve
    }) as never,
  )
  scanPhoto.mockReturnValueOnce(new Promise(() => undefined))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('scan-library'))
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await act(async () => resolvePick?.({ canceled: false, assets: [{ uri: 'file:///cache/raced.jpg' }] }))
  expect(deletePickedImage).toHaveBeenCalledWith('file:///cache/raced.jpg')
  expect(scanStill).not.toHaveBeenCalled()
})
