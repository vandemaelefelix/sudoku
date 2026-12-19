import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useRouter } from 'expo-router'
import { AppState } from 'react-native'
import { deletePickedImage, stillPhoto } from '@/scan/photoFile'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { useCameraPermission, usePhotoOutput } from 'react-native-vision-camera'
import { createTectonicScanner, TECTONIC_NO_GRID } from '@/scanner'
import { READ_TIMEOUT_MS } from '@/scan/constants/tectonicRead.constants'
import { useScanShare } from '@/scanShare/hooks/useScanShare'
import { offeredScan, offerScan } from '@/tectonic/utils/scanHandoff'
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
        waiting: { value: false, get: () => false },
        captureFrame: { get: () => null },
        stepClock: () => undefined,
      }
    },
  }
})
jest.mock('expo-router', () => ({ useRouter: jest.fn() }))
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
  offerScan(null)
  jest.mocked(useRouter).mockReturnValue({ replace, dismissTo } as unknown as ReturnType<typeof useRouter>)
  jest.mocked(usePhotoOutput).mockReturnValue({ capturePhoto: jest.fn(async () => photo) } as never)
  jest.mocked(createTectonicScanner).mockResolvedValue({ scanPhoto, scanStill })
})

it('hands the scan to the correction route in memory and never touches the upload', async () => {
  const fetchSpy = jest.spyOn(globalThis, 'fetch')
  scanPhoto.mockResolvedValue(ok)
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/tectonic/correct'))
  expect(offeredScan()).toBe(board)
  expect(photo.dispose).toHaveBeenCalled()
  expect(jest.mocked(useScanShare)).not.toHaveBeenCalled()
  expect(fetchSpy).not.toHaveBeenCalled()
})

it('shows the reason and a retry for a page without a grid, and the camera comes back', async () => {
  scanPhoto.mockResolvedValue(failure(TECTONIC_NO_GRID))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  expect(await screen.findByTestId('tectonic-scan-failure')).toBeTruthy()
  expect(screen.getByText(/shows no grid/)).toBeTruthy()
  expect(replace).not.toHaveBeenCalled()
  expect(offeredScan()).toBeNull()
  fireEvent.press(screen.getByTestId('tectonic-scan-retry'))
  expect(screen.getByTestId('tectonic-scan-shutter')).toBeTruthy()
})

it('offers the measured walls of a failed scan for a fix by hand', async () => {
  scanPhoto.mockResolvedValue(failure('a region has more than 9 cells', board))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  fireEvent.press(await screen.findByTestId('tectonic-scan-fix'))
  expect(offeredScan()).toBe(board)
  expect(replace).toHaveBeenCalledWith('/tectonic/correct')
})

it('shows the failure when the scanner throws', async () => {
  scanPhoto.mockRejectedValue(new Error('no model'))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  expect(await screen.findByTestId('tectonic-scan-failure')).toBeTruthy()
})

it('reads an image from the photo library', async () => {
  jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///cache/picked.jpg' }],
  } as never)
  scanStill.mockResolvedValue(ok)
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('scan-library'))
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/tectonic/correct'))
  expect(scanPhoto).not.toHaveBeenCalled()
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

it('does not route when the player leaves during the read', async () => {
  let finish: ((value: unknown) => void) | undefined
  scanPhoto.mockReturnValue(new Promise((resolve) => (finish = resolve)))
  const view = render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  await waitFor(() => expect(scanPhoto).toHaveBeenCalled())
  view.unmount()
  await act(async () => finish?.(ok))
  expect(replace).not.toHaveBeenCalled()
  expect(offeredScan()).toBeNull()
})

it('offers a blank board when the scan found no walls', async () => {
  scanPhoto.mockResolvedValue(failure(TECTONIC_NO_GRID))
  render(<TectonicScanScreen />)
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  fireEvent.press(await screen.findByTestId('tectonic-scan-fix'))
  expect(offeredScan()).toMatchObject({ rows: 8, cols: 7, uncertain: [] })
  expect(offeredScan()?.edges.every((edge) => !edge.thick)).toBe(true)
  expect(replace).toHaveBeenCalledWith('/tectonic/correct')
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
    expect(replace).not.toHaveBeenCalled()
    // Retry works: a new read can start.
    fireEvent.press(screen.getByTestId('tectonic-scan-retry'))
    scanPhoto.mockResolvedValueOnce(ok)
    fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0)
    })
    expect(replace).toHaveBeenCalledWith('/tectonic/correct')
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

it('plays the transition while the read runs, hides the shutter, and opens the correction route when it ends', async () => {
  let finish: ((value: unknown) => void) | undefined
  scanPhoto.mockReturnValue(new Promise((resolve) => (finish = resolve)))
  render(<TectonicScanScreen />)
  expect(screen.queryByTestId('transition-canvas')).toBeNull()
  fireEvent.press(screen.getByTestId('tectonic-scan-shutter'))
  expect(await screen.findByTestId('transition-canvas')).toBeTruthy()
  expect(screen.queryByTestId('tectonic-scan-shutter')).toBeNull()
  expect(replace).not.toHaveBeenCalled()
  await act(async () => finish?.(ok))
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/tectonic/correct'))
  expect(offeredScan()).toBe(board)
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
  await waitFor(() => expect(replace).toHaveBeenCalled())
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

it('shows the busy view during a library import even when camera permission is denied', async () => {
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
    expect(await screen.findByTestId('tectonic-scan-busy')).toBeTruthy()
    await act(async () => finish?.(ok))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/tectonic/correct'))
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
