import { act, renderHook } from '@testing-library/react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useCameraDevice } from 'react-native-vision-camera'
import { getCameraZoomInfo } from '@modules/camera-zoom-info'
import { useScanCamera } from './useScanCamera'

jest.mock('@modules/camera-zoom-info', () => ({ getCameraZoomInfo: jest.fn(async () => null) }))

type Handlers = {
  config: {
    onStart: () => void
    onUpdate: (event: { scale: number }) => void
    onEnd: (event: { x: number; y: number }, success: boolean) => void
  }
}

const tripleCamera = {
  id: 'back',
  minZoom: 1,
  maxZoom: 100,
  zoomLensSwitchFactors: [2, 10],
  physicalDevices: [{ type: 'ultra-wide-angle' }, { type: 'wide-angle' }, { type: 'telephoto' }],
  supportsFocusMetering: true,
}

function givenDevice(over: object = {}) {
  jest.mocked(useCameraDevice).mockReturnValue({ ...tripleCamera, ...over } as never)
}

function fakeCamera() {
  const controller = {
    zoom: 2,
    minZoom: 1,
    maxZoom: 20,
    displayableZoomFactor: 1,
    setZoom: jest.fn(async () => undefined),
    cancelZoomAnimation: jest.fn(async () => undefined),
    startZoomAnimation: jest.fn(async () => undefined),
  }
  return { controller, focusTo: jest.fn(async () => undefined) }
}

/** The hook with a started camera. */
async function started() {
  const view = renderHook(() => useScanCamera())
  const camera = fakeCamera()
  view.result.current.cameraRef.current = camera as never
  await act(async () => view.result.current.onStarted())
  const gestures = () => (view.result.current.gesture as unknown as { gestures: [Handlers, Handlers] }).gestures
  return { ...view, camera, pinch: () => gestures()[0].config, tap: () => gestures()[1].config }
}

beforeEach(() => {
  givenDevice()
  jest.spyOn(console, 'log').mockImplementation(() => undefined)
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

it('opens at display 1x: the wide lens of a camera with an ultra-wide lens', () => {
  const { result } = renderHook(() => useScanCamera())
  expect(result.current.initialZoom).toBe(2)
  expect(result.current.zoom.get() * result.current.multiplier).toBe(1)
})

it('gives the Camera no zoom when raw 1 is 1x', () => {
  givenDevice({ physicalDevices: [], zoomLensSwitchFactors: [] })
  const { result } = renderHook(() => useScanCamera())
  expect(result.current.initialZoom).toBeUndefined()
})

it('keeps the presets inside the range of the started controller', async () => {
  const { result } = await started()
  expect(result.current.presets.map((preset) => preset.display)).toEqual([0.5, 1, 2, 5])
})

it('takes the crop stops and the multiplier of the zoom module', async () => {
  jest.mocked(getCameraZoomInfo).mockResolvedValueOnce({
    stops: [2, 10, 4, 16],
    displayMultiplier: 0.5,
    minZoom: 1,
    maxZoom: 100,
    details: '',
  })
  const { result } = await started()
  expect(result.current.presets.map((preset) => preset.display)).toEqual([0.5, 1, 2, 5, 8])
})

it('animates to a preset and counts the change', async () => {
  const { result, camera } = await started()
  act(() => result.current.selectPreset(4))
  expect(camera.controller.startZoomAnimation).toHaveBeenCalledWith(4, expect.any(Number))
  expect(result.current.zoom.get()).toBe(4)
  expect(result.current.target.get()).toBe(4)
  expect(result.current.zoomChanges.get()).toBe(1)
})

it('jumps to a preset with Reduce Motion', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  const { result, camera } = await started()
  act(() => result.current.selectPreset(4))
  expect(camera.controller.startZoomAnimation).not.toHaveBeenCalled()
  expect(camera.controller.setZoom).toHaveBeenCalledWith(4)
  expect(result.current.zoom.get()).toBe(4)
  jest.mocked(useReducedMotion).mockReturnValue(false)
})

it('counts no change for the preset of the zoom of this moment', async () => {
  const { result, camera } = await started()
  act(() => result.current.selectPreset(2))
  expect(camera.controller.startZoomAnimation).not.toHaveBeenCalled()
  expect(result.current.zoomChanges.get()).toBe(0)
})

it('zooms with a pinch from the zoom at its start, inside the range', async () => {
  const { result, camera, pinch } = await started()
  act(() => pinch().onStart())
  act(() => pinch().onUpdate({ scale: 1.5 }))
  expect(camera.controller.setZoom).toHaveBeenLastCalledWith(3)
  act(() => pinch().onUpdate({ scale: 100 }))
  expect(camera.controller.setZoom).toHaveBeenLastCalledWith(20)
  expect(result.current.zoom.get()).toBe(20)
  expect(camera.controller.cancelZoomAnimation).toHaveBeenCalled()
  expect(result.current.zoomChanges.get()).toBe(2)
})

it('starts a pinch during a preset animation from the zoom of the camera', async () => {
  const { result, camera, pinch } = await started()
  act(() => result.current.selectPreset(4))
  camera.controller.zoom = 3
  act(() => pinch().onStart())
  expect(result.current.zoom.get()).toBe(3)
  act(() => pinch().onUpdate({ scale: 1.5 }))
  expect(camera.controller.setZoom).toHaveBeenLastCalledWith(4.5)
})

it('focuses on a tap and removes the ring after a moment', async () => {
  const { result, camera, tap } = await started()
  jest.useFakeTimers()
  act(() => tap().onEnd({ x: 10, y: 20 }, true))
  expect(camera.focusTo).toHaveBeenCalledWith({ x: 10, y: 20 })
  expect(result.current.focus).toMatchObject({ x: 10, y: 20 })
  act(() => jest.runAllTimers())
  expect(result.current.focus).toBeNull()
})

it('does nothing on a tap on a camera without focus metering', async () => {
  givenDevice({ supportsFocusMetering: false })
  const { result, camera, tap } = await started()
  act(() => tap().onEnd({ x: 10, y: 20 }, true))
  expect(camera.focusTo).not.toHaveBeenCalled()
  expect(result.current.focus).toBeNull()
})
