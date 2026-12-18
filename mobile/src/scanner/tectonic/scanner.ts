import type { Image } from 'react-native-nitro-image'
import type { Photo } from 'react-native-vision-camera'
import { createWorkletRuntime, runOnRuntimeAsync, type WorkletRuntime } from 'react-native-worklets'
import type { OutputIndex, TfliteModel } from '@/scanner/classifier'
import { errorMessage } from '@/utils/log.utils'
import { fastOpencv } from './cv/fastOpencv'
import { loadDigitModel } from './digits/model'
import { searchRect } from '@/scanner/photoGeometry'
import type { ImageSource } from '@/scanner/recognise'
import type { Img, Point } from '@/scanner/tectonic/cv/cv'
import type { Quad, Rect } from '@/utils/geometry.utils'
import { rawToRgb } from './rawRgb'
import { type BoardScan, plausibleHint, scanBoard } from './scan'

/** The long side, in px, that the scan reads. A phone photo is larger and gains nothing from it. */
export const MAX_SIDE = 2000

/** The time, in ms, after which the retry ladder starts no new stage. The read of a good photo takes 2 to 3 s. */
export const BUDGET_MS = 8000

/** The attempts of a read from the camera: the locked outline, the best outline, and one retry. */
export const LIVE_ATTEMPTS = 3

/** The long side of the flat grid in px. The Python scanner uses 1600. The extra size costs time and adds no cells. */
export const FLAT_LONG_SIDE = 1200

/** The crop around a locked outline grows by this share of the outline size on each side. */
export const CROP_GROW = 0.15

/** A read of the crop with a lower confidence than this runs again on the whole photo. */
export const CROP_FALLBACK_BELOW = 0.45

/** A crop of more than this share of the photo saves too little to be worth the second read. */
const CROP_MAX_SHARE = 0.85

/** The whole-photo read after a weak crop gets at least this many ms. */
const MIN_FALLBACK_MS = 2000

/**
 * Neither call rejects: a failure is a result with ok false. The caller disposes the image of scanStill.
 * quad: the grid that the live camera locked, normalised to the upright photo. The scan tries it first.
 */
export type TectonicScanner = {
  scanPhoto(photo: Photo, quad?: Quad | null): Promise<BoardScan>
  scanStill(image: Image): Promise<BoardScan>
}

function failed(reason: string): BoardScan {
  'worklet'
  return { ok: false, reason, walls: null, confidence: 0, attempts: [], warnings: [], timings: [] }
}

function better(a: BoardScan, b: BoardScan): boolean {
  'worklet'
  if (a.ok !== b.ok) return a.ok
  return a.confidence > b.confidence
}

/** The crop around the locked outline, or null when there is no outline, it is not plausible or it covers most of the photo. */
function cropAround(quad: Quad | null, width: number, height: number): Rect | null {
  'worklet'
  if (quad === null) return null
  const pixels = quad.map((p) => ({ x: p.x * width, y: p.y * height }))
  if (!plausibleHint(pixels, width, height)) return null
  const rect = searchRect(quad, width, height, CROP_GROW)
  return rect.width * rect.height > CROP_MAX_SHARE * width * height ? null : rect
}

function readImage(
  image: ImageSource,
  quad: Quad | null,
  model: TfliteModel,
  outputs: OutputIndex,
  live: boolean,
): BoardScan {
  'worklet'
  let upright: ImageSource | null = null
  try {
    const started = Date.now()
    // A resize draws the image upright (EXIF), as the Sudoku scanner does. The hint is normalised to the upright photo.
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
    upright = image.resize(Math.round(image.width * scale), Math.round(image.height * scale))
    const raw = upright.toRawPixelData()
    const resized = Date.now()
    const crop = cropAround(quad, raw.width, raw.height)
    const rgb = rawToRgb(fastOpencv, raw, crop ?? undefined)
    let rgbMs = Date.now() - resized
    const read = (pixels: Img, hint: Point[] | undefined, budgetMs: number): BoardScan =>
      scanBoard(fastOpencv, pixels, model, outputs, {
        budgetMs,
        settings: { flatLongSide: FLAT_LONG_SIDE },
        ...(live ? { maxAttempts: LIVE_ATTEMPTS } : {}),
        ...(hint === undefined ? {} : { hint }),
      })
    const origin = crop ?? { x: 0, y: 0 }
    const offset = (p: Point): Point => ({ x: p.x + origin.x, y: p.y + origin.y })
    const hint =
      quad === null ? undefined : quad.map((p) => ({ x: p.x * raw.width - origin.x, y: p.y * raw.height - origin.y }))
    let result = read(rgb, hint, BUDGET_MS)
    if (crop !== null && result.ok) {
      result = { ...result, quad: result.quad.map(offset), corners: result.corners?.map(offset) ?? null }
    }
    if (crop !== null && !(result.ok && result.confidence >= CROP_FALLBACK_BELOW)) {
      // The outline may be wrong: the search must see the whole photo.
      const left = BUDGET_MS - (Date.now() - started)
      const rgbStarted = Date.now()
      const fullRgb = rawToRgb(fastOpencv, raw)
      rgbMs += Date.now() - rgbStarted
      const whole = read(fullRgb, undefined, Math.max(left, MIN_FALLBACK_MS))
      result = better(whole, result) ? whole : result
    }
    return {
      ...result,
      timings: [['resize', resized - started], ['rgb', rgbMs], ...result.timings],
    }
  } catch (error) {
    return failed(errorMessage(error))
  } finally {
    upright?.dispose()
  }
}

function readStill(image: ImageSource, quad: Quad | null, model: TfliteModel, outputs: OutputIndex): BoardScan {
  'worklet'
  return readImage(image, quad, model, outputs, false)
}

function readPhoto(
  photo: { toImage(): ImageSource },
  quad: Quad | null,
  model: TfliteModel,
  outputs: OutputIndex,
): BoardScan {
  'worklet'
  let image: ImageSource
  try {
    image = photo.toImage()
  } catch (error) {
    return failed(errorMessage(error))
  }
  try {
    return readImage(image, quad, model, outputs, true)
  } finally {
    image.dispose()
  }
}

let runtime: WorkletRuntime | null = null
let scanner: Promise<TectonicScanner> | null = null

function tectonicRuntime(): WorkletRuntime {
  if (runtime == null) runtime = createWorkletRuntime({ name: 'tectonic-scanner' })
  return runtime
}

/** Loads the digit model once per app. A failed load is tried again at the next call. */
export function createTectonicScanner(): Promise<TectonicScanner> {
  if (scanner == null) {
    const loading = load()
    scanner = loading
    loading.catch(() => {
      if (scanner === loading) scanner = null
    })
  }
  return scanner
}

async function load(): Promise<TectonicScanner> {
  const { model, manifest } = await loadDigitModel()
  const outputs = manifest.outputs
  const run = <T>(
    worklet: (source: T, q: Quad | null, m: TfliteModel, o: OutputIndex) => BoardScan,
    source: T,
    quad: Quad | null,
  ) =>
    runOnRuntimeAsync(tectonicRuntime(), worklet, source, quad, model, outputs).catch((error: unknown) =>
      failed(errorMessage(error)),
    )
  return {
    scanPhoto: (photo, quad = null) => run(readPhoto, photo as unknown as { toImage(): ImageSource }, quad),
    scanStill: (image) => run(readStill, image as unknown as ImageSource, null),
  }
}
