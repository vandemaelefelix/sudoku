import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Platform } from 'react-native'
import { Easing, ReduceMotion, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { type CameraController, type CameraRef, useCameraDevice } from 'react-native-vision-camera'
import { type CameraZoomInfo, getCameraZoomInfo } from '@modules/camera-zoom-info'
import { clampZoom, fallbackMultiplier, rampEasing, zoomPresets } from '@/scan/utils/zoom.utils'
import { devLog, devWarn, errorMessage } from '@/utils/log.utils'
import { scanGesture } from './scanGesture'
import { FOCUS_RING_MS, IOS_LENSES, ZOOM_DURATION_ANDROID_MS, ZOOM_RATE_IOS } from './useScanCamera.constants'

/** x, y: view points of the camera. */
export type FocusPoint = { x: number; y: number; id: number }

/**
 * The timing of the native zoom animation, so the text of the zoom bar moves with the preview. Android runs a
 * ValueAnimator (sine ease in and out, fixed duration). iOS ramps at a fixed number of doublings per second, so its
 * curve is exponential.
 */
function zoomTiming(from: number, to: number) {
  const reduceMotion = ReduceMotion.Never
  if (Platform.OS === 'android') {
    return { duration: ZOOM_DURATION_ANDROID_MS, easing: Easing.inOut(Easing.sin), reduceMotion }
  }
  return {
    duration: (Math.abs(Math.log2(to / from)) / ZOOM_RATE_IOS) * 1000,
    easing: rampEasing(to / from),
    reduceMotion,
  }
}

function warn(what: string) {
  return (error: unknown) => devWarn('camera', `${what} failed: ${errorMessage(error)}`)
}

/**
 * The back camera of a scan screen: all its lenses, the zoom presets, pinch and tap-to-focus. Give cameraRef, initialZoom
 * and onStarted to the Camera, and gesture and focus to the CameraTouchLayer.
 * zoom, target and the presets hold raw factors of the controller. multiplier gives the display factor. zoom follows the
 * preview, also during an animation. target is the zoom that the player asked for. Both are shared values, so a pinch
 * renders no screen. With Reduce Motion a preset jumps.
 * zoomChanges counts the zoom changes of the player, so the lock-on can start its dwell again.
 */
export function useScanCamera() {
  const device = useCameraDevice('back', Platform.OS === 'ios' ? IOS_LENSES : undefined)
  const cameraRef = useRef<CameraRef>(null)
  const zoomChanges = useSharedValue(0)
  const fallback = fallbackMultiplier(
    device?.physicalDevices?.some((lens) => lens.type === 'ultra-wide-angle') ?? false,
    device?.zoomLensSwitchFactors ?? [],
  )
  // Raw 1 is the default of the camera. Then the Camera gets no zoom prop.
  const initialZoom = fallback === 1 ? undefined : 1 / fallback
  const [controller, setController] = useState<CameraController | null>(null)
  const [info, setInfo] = useState<CameraZoomInfo | null>(null)
  const [focus, setFocus] = useState<FocusPoint | null>(null)
  const zoom = useSharedValue(initialZoom ?? 1)
  const target = useSharedValue(initialZoom ?? 1)
  const reduceMotion = useReducedMotion()
  const pinchFrom = useSharedValue(1)

  const multiplier = info?.displayMultiplier ?? fallback
  // The range of the controller, not of the device: the format of the session can lower the maximum.
  const min = controller?.minZoom ?? device?.minZoom
  const max = controller?.maxZoom ?? device?.maxZoom
  const stops = info?.stops ?? device?.zoomLensSwitchFactors
  const presets = useMemo(
    () => (min === undefined || max === undefined ? [] : zoomPresets({ min, max }, multiplier, stops ?? [])),
    [min, max, multiplier, stops],
  )

  const onStarted = useCallback(() => {
    const started = cameraRef.current?.controller
    if (device == null || started == null) return
    setController(started)
    // A restart can reset the zoom (CameraX does), so the bar reads it again.
    zoom.set(started.zoom)
    target.set(started.zoom)
    devLog(
      'camera',
      JSON.stringify({
        id: device.id,
        type: device.type,
        lenses: device.physicalDevices?.map((lens) => lens.type),
        minZoom: device.minZoom,
        maxZoom: device.maxZoom,
        zoomLensSwitchFactors: device.zoomLensSwitchFactors,
        zoom: started.zoom,
        controllerMinZoom: started.minZoom,
        controllerMaxZoom: started.maxZoom,
        displayableZoomFactor: started.displayableZoomFactor,
      }),
    )
    getCameraZoomInfo(device.id)
      .then((found) => {
        devLog('camera', `zoom info ${JSON.stringify(found)}`)
        setInfo(found)
      })
      .catch(warn('the zoom info'))
  }, [device, zoom, target])

  /** Keeps a zoom of the player inside the range. Null when it changes nothing. */
  const change = useCallback(
    (raw: number) => {
      if (controller === null) return null
      const next = clampZoom(raw, { min: controller.minZoom, max: controller.maxZoom })
      if (next === target.get()) return null
      target.set(next)
      zoomChanges.set(zoomChanges.get() + 1)
      return next
    },
    [controller, target, zoomChanges],
  )

  const selectPreset = useCallback(
    (raw: number) => {
      const next = change(raw)
      if (next === null) return
      if (reduceMotion) {
        zoom.set(next)
        controller?.setZoom(next).catch(warn('the zoom'))
        return
      }
      zoom.set(withTiming(next, zoomTiming(zoom.get(), next)))
      const rate = Platform.OS === 'android' ? ZOOM_DURATION_ANDROID_MS : ZOOM_RATE_IOS
      // A newer preset or a pinch cancels the animation, which rejects it.
      controller?.startZoomAnimation(next, rate).catch(warn('the zoom animation'))
    },
    [change, controller, reduceMotion, zoom],
  )

  const supportsFocus = device?.supportsFocusMetering === true
  const gesture = useMemo(
    () =>
      scanGesture({
        onPinchStart: () => {
          // A pinch can start during a preset animation: it starts from the zoom of the camera.
          const from = controller?.zoom ?? zoom.get()
          pinchFrom.set(from)
          // The set also cancels the animation of the shared value.
          zoom.set(from)
          target.set(from)
          // On Android a running animation would keep writing over the pinch.
          controller?.cancelZoomAnimation().catch(warn('the zoom cancel'))
        },
        onPinch: (scale) => {
          const next = change(pinchFrom.get() * scale)
          if (next === null) return
          zoom.set(next)
          controller?.setZoom(next).catch(warn('the zoom'))
        },
        onTap: (x, y) => {
          if (supportsFocus && controller !== null) setFocus((last) => ({ x, y, id: (last?.id ?? 0) + 1 }))
        },
      }),
    [change, controller, pinchFrom, supportsFocus, target, zoom],
  )

  useEffect(() => {
    if (focus === null) return
    // A second tap cancels the first focus, which rejects it.
    cameraRef.current?.focusTo({ x: focus.x, y: focus.y }).catch(warn('the focus'))
    const timer = setTimeout(() => setFocus(null), FOCUS_RING_MS)
    return () => clearTimeout(timer)
  }, [focus])

  return {
    device,
    cameraRef,
    initialZoom,
    onStarted,
    gesture,
    focus,
    presets,
    zoom,
    target,
    multiplier,
    selectPreset,
    zoomChanges,
  }
}
