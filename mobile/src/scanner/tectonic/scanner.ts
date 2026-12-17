import type { Image } from 'react-native-nitro-image'
import type { Photo } from 'react-native-vision-camera'
import { createWorkletRuntime, runOnRuntimeAsync, type WorkletRuntime } from 'react-native-worklets'
import type { OutputIndex, TfliteModel } from '@/scanner/classifier'
import { errorMessage } from '@/utils/log.utils'
import { fastOpencv } from './cv/fastOpencv'
import { loadDigitModel } from './digits/model'
import { toRgb } from '@/scanner/pixels'
import type { ImageSource } from '@/scanner/recognise'
import type { Quad } from '@/utils/geometry.utils'
import { type BoardScan, scanBoard } from './scan'

/** The long side, in px, that the scan reads. A phone photo is larger and gains nothing from it. */
export const MAX_SIDE = 2000

/** The time, in ms, after which the retry ladder starts no new attempt. */
export const BUDGET_MS = 20000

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
  return { ok: false, reason, walls: null, confidence: 0, attempts: [], warnings: [] }
}

function readImage(image: ImageSource, quad: Quad | null, model: TfliteModel, outputs: OutputIndex): BoardScan {
  'worklet'
  let upright: ImageSource | null = null
  try {
    // A resize draws the image upright (EXIF), as the Sudoku scanner does.
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
    upright = image.resize(Math.round(image.width * scale), Math.round(image.height * scale))
    const raw = upright.toRawPixelData()
    const pixels = { data: toRgb(raw), width: raw.width, height: raw.height, channels: 3 as const }
    const hint = quad === null ? undefined : quad.map((p) => ({ x: p.x * raw.width, y: p.y * raw.height }))
    return scanBoard(fastOpencv, pixels, model, outputs, {
      budgetMs: BUDGET_MS,
      ...(hint === undefined ? {} : { hint }),
    })
  } catch (error) {
    return failed(errorMessage(error))
  } finally {
    upright?.dispose()
  }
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
    return readImage(image, quad, model, outputs)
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
    scanStill: (image) => run(readImage, image as unknown as ImageSource, null),
  }
}
