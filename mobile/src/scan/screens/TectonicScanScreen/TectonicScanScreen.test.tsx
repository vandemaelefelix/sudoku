import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useRouter } from 'expo-router'
import { deletePickedImage, stillPhoto } from '@/scan/photoFile'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { usePhotoOutput } from 'react-native-vision-camera'
import { createTectonicScanner, TECTONIC_NO_GRID } from '@/scanner'
import { useScanShare } from '@/scanShare/hooks/useScanShare'
import { offeredScan, offerScan } from '@/tectonic/utils/scanHandoff'
import { TectonicScanScreen } from './TectonicScanScreen'

jest.mock('expo-router', () => ({ useRouter: jest.fn() }))
jest.mock('@/scanner', () => ({
  ...jest.requireActual('@/scanner'),
  createTectonicScanner: jest.fn(),
}))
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
const ok = { ok: true, board, confidence: 0.9, quad: [], corners: null, attempts: [], warnings: [] }
const failure = (reason: string, walls: unknown = null) => ({
  ok: false,
  reason,
  walls,
  confidence: 0,
  attempts: [],
  warnings: [],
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
  expect(screen.queryByTestId('tectonic-scan-fix')).toBeNull()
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
  await screen.findByTestId('tectonic-scan-busy')
  view.unmount()
  await act(async () => finish?.(ok))
  expect(replace).not.toHaveBeenCalled()
  expect(offeredScan()).toBeNull()
})
