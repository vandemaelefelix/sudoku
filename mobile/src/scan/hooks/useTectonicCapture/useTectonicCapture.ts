import type { SkImage } from '@shopify/react-native-skia'
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { type SharedValue, useReducedMotion, useSharedValue } from 'react-native-reanimated'
import type { CameraPhotoOutput } from 'react-native-vision-camera'
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets'
import type { TectonicBoardScan } from '@/scanner'
import { type CapturePhase, crossFadeOf, gatesOf, LIVE, reduceAttempt } from '@/scan/hooks/useCaptureSession'
import type { FrameDetection } from '@/scan/hooks/useFrameTracking'
import { useTransitionClock } from '@/scan/hooks/useTransitionClock'
import type { ScanOrigin } from '@/scan/utils/captureResult.utils'
import { claimLock, createLockLatch, type LockSource } from '@/scan/utils/lockOn.utils'
import { toPreview } from '@/scan/utils/preview.utils'
import type { CaptureFrame, Shimmer } from '@/scan/utils/transition.utils'
import type { Quad, Rect, ViewSize } from '@/utils/geometry.utils'
import { devLog } from '@/utils/log.utils'
import { deletePickedImage } from '@/scan/photoFile'
import { runTectonicCapture, runTectonicImport, type TectonicRunContext } from './tectonicCaptureRun'

/**
 * What the Tectonic overlay and transition read. It has the members of the Sudoku capture session that EffectCanvas and
 * TransitionCanvas use, and the result of the read. startImport: the same for an image from the photo library (no photo image, so the
 * transition cross-fades). phase: live, capturing (lock-on to the end of the transition) or review (the
 * transition ended on an ok result). result: null until the read settles. A failed result keeps the phase on capturing: the
 * screen then shows the failure.
 */
export type TectonicCaptureSession = {
  phase: CapturePhase
  origin: ScanOrigin
  result: TectonicBoardScan | null
  quad: Quad | null
  photoShown: boolean
  crossFade: boolean
  startImport: (uri: string) => void
  startCapture: (quad: Quad | null, source?: LockSource) => void
  stepClock: (timestamp: number) => void
  clock: SharedValue<number>
  resultsAt: SharedValue<number>
  shimmer: SharedValue<Shimmer>
  captureFrame: SharedValue<CaptureFrame | null>
  image: SharedValue<SkImage | null>
}

/**
 * The capture of the Tectonic scan, from lock-on to the end of the transition. A thin hook that composes the pieces of the Sudoku
 * capture (the attempt reducer, the transition clock, the lock latch): it has no photo library import and no upload. grid: where the
 * transition ends, in view points (the board of the correction screen).
 */
export function useTectonicCapture({
  photoOutput,
  grid,
  detection,
  viewSize,
  boardReady,
}: {
  photoOutput: Pick<CameraPhotoOutput, 'capturePhoto'>
  /** True once the correction board has mounted under the transition. The results gate stays closed until then, so no digit sweeps in before its cell exists. */
  boardReady: boolean
  grid: Rect
  detection: SharedValue<FrameDetection | null>
  viewSize: SharedValue<ViewSize>
}): TectonicCaptureSession {
  const [attempt, change] = useReducer(reduceAttempt<TectonicBoardScan>, LIVE)
  const reduceMotion = useReducedMotion()
  const output = useRef(photoOutput)
  const generation = useRef(0)
  const mounted = useRef(true)
  const latch = useRef(createLockLatch())
  const latest = useRef(attempt)
  const shownImage = useRef<SkImage | null>(null)
  const image = useSharedValue<SkImage | null>(null)

  const crossFade = crossFadeOf(attempt, reduceMotion)
  const { photo: photoReady, results: resultsOk } = gatesOf(attempt)
  const resultsReady = resultsOk && boardReady

  useEffect(() => {
    output.current = photoOutput
  }, [photoOutput])
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    latest.current = attempt
  }, [attempt])
  useEffect(() => {
    if (attempt.image != null) image.set(attempt.image)
  }, [attempt.image, image])

  // The UI thread lets go of the image first, and the JS thread disposes it after that (it can draw the image for one more frame).
  useEffect(
    () => () => {
      generation.current++
      const shown = shownImage.current
      shownImage.current = null
      if (shown == null) return
      const dispose = () => shown.dispose()
      scheduleOnUI(() => {
        'worklet'
        image.set(null)
        scheduleOnRN(dispose)
      })
    },
    [image],
  )

  const startCapture = useCallback(
    (quad: Quad | null, source: LockSource = 'auto') => {
      if (!claimLock(latch.current, source, Date.now())) return
      const aspect = detection.get()?.aspect ?? 0
      change({
        type: 'start',
        quad,
        lockedView: quad == null ? null : toPreview(quad, aspect, viewSize.get()),
        origin: 'camera',
      })
      const attemptId = ++generation.current
      const context: TectonicRunContext = {
        current: () => generation.current === attemptId,
        change,
        keepImage: (kept) => {
          shownImage.current = kept
        },
      }
      void runTectonicCapture(
        context,
        () => output.current.capturePhoto({ enableShutterSound: false }, {}),
        quad,
        aspect,
      )
    },
    [detection, viewSize],
  )

  const startImport = useCallback((uri: string) => {
    // The picker can close after the screen unmounted, or a shutter tap can have won. Neither may start a read.
    if (!mounted.current || !claimLock(latch.current, 'import', Date.now())) {
      deletePickedImage(uri)
      return
    }
    change({ type: 'start', quad: null, lockedView: null, origin: 'library' })
    const attemptId = ++generation.current
    void runTectonicImport({ current: () => generation.current === attemptId, change, keepImage: () => undefined }, uri)
  }, [])

  const finish = useCallback(() => {
    const done = latest.current
    if (done.phase !== 'capturing' || done.result?.ok !== true) return
    if (latch.current.source != null) devLog('scan', `transition done in ${Date.now() - latch.current.at} ms`)
    change({ type: 'end' })
  }, [])

  const { clock, shimmer, resultsAt, captureFrame, stepClock } = useTransitionClock({
    started: attempt.phase !== 'live',
    crossFade,
    lockedView: attempt.lockedView,
    grid,
    gates: { photo: photoReady, results: resultsReady },
    onEnd: finish,
  })

  return {
    phase: attempt.phase,
    origin: attempt.origin,
    result: attempt.result,
    quad: attempt.quad,
    photoShown: attempt.image != null,
    crossFade,
    startImport,
    startCapture,
    stepClock,
    clock,
    resultsAt,
    shimmer,
    captureFrame,
    image,
  }
}
