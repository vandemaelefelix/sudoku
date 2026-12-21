import type { SkImage } from '@shopify/react-native-skia'
import type { Photo } from 'react-native-vision-camera'
import { createTectonicScanner, type TectonicBoardScan } from '@/scanner'
import { READ_TIMEOUT_MS } from '@/scan/constants/tectonicRead.constants'
import type { Change } from '@/scan/hooks/useCaptureSession'
import { IMAGE_MAX_SIDE } from '@/scan/hooks/useCaptureSession/useCaptureSession.constants'
import { photoToSkImage } from '@/scan/utils/photoImage.utils'
import { deletePickedImage, stillPhoto } from '@/scan/photoFile'
import { sameAspect, uprightAspect } from '@/scan/utils/preview.utils'
import { withTimeout } from '@/scan/utils/readTimeout.utils'
import type { Quad } from '@/utils/geometry.utils'
import { devWarn, errorMessage } from '@/utils/log.utils'

/** The reason of the failed result that a read gets when it runs out of time. The screen shows the timeout text for it. */
export const READ_TIMED_OUT_REASON = 'the read took too long'

/** The same shape as the Sudoku RunContext: current is false once a newer attempt starts or the screen unmounts. */
export type TectonicRunContext = {
  current(): boolean
  change(change: Change<TectonicBoardScan>): void
  keepImage(image: SkImage): void
}

function failure(reason: string): TectonicBoardScan {
  return { ok: false, reason, walls: null, confidence: 0, attempts: [], warnings: [], timings: [] }
}

/**
 * The Tectonic import: an image from the photo library, read like a photo but with no locked grid and no photo image for the
 * transition. uri: the cache copy of the picker. The run deletes it at the end. It never throws.
 */
export async function runTectonicImport({ current, change }: TectonicRunContext, uri: string): Promise<void> {
  const guarded = (next: Change<TectonicBoardScan>) => {
    if (current()) change(next)
  }
  guarded({ type: 'imageFailed' })
  try {
    const scanner = await createTectonicScanner()
    const image = await stillPhoto(uri).toImageAsync()
    try {
      guarded({ type: 'result', result: await withTimeout(scanner.scanStill(image), READ_TIMEOUT_MS) })
    } finally {
      image.dispose()
    }
  } catch (error) {
    const timedOut = errorMessage(error) === READ_TIMED_OUT_REASON
    guarded({ type: 'result', result: failure(timedOut ? READ_TIMED_OUT_REASON : errorMessage(error)) })
  } finally {
    deletePickedImage(uri)
  }
}

/**
 * The Tectonic capture: the photo first, then the scan and the Skia image of the photo in parallel (SUD-02: the photo stays in
 * memory). quad: the locked grid, normalised to the frame. frameAspect: the aspect of the frames at lock-on. It never throws: a
 * failure settles as a failed result. The read ends with a result, a failure or a timeout.
 */
export async function runTectonicCapture(
  { current, change, keepImage }: TectonicRunContext,
  takePhoto: () => Promise<Photo>,
  quad: Quad | null,
  frameAspect: number,
): Promise<void> {
  const guarded = (next: Change<TectonicBoardScan>) => {
    if (current()) change(next)
  }
  let photo: Photo
  try {
    // The camera must still run here, so the photo comes before every await on the scanner.
    photo = await takePhoto()
  } catch (error) {
    guarded({ type: 'imageFailed' })
    guarded({ type: 'result', result: failure(errorMessage(error)) })
    return
  }
  // The quad fits the photo only when both have the same field of view (ADR-002).
  let locked = quad
  if (quad != null && !sameAspect(uprightAspect(photo.width, photo.height, photo.orientation), frameAspect)) {
    locked = null
    guarded({ type: 'dropQuad' })
  }
  const scan = async () => {
    try {
      const scanner = await createTectonicScanner()
      guarded({ type: 'result', result: await withTimeout(scanner.scanPhoto(photo, locked), READ_TIMEOUT_MS) })
    } catch (error) {
      const timedOut = errorMessage(error) === READ_TIMED_OUT_REASON
      guarded({ type: 'result', result: failure(timedOut ? READ_TIMED_OUT_REASON : errorMessage(error)) })
    }
  }
  const convert = async () => {
    try {
      const converted = await photoToSkImage(photo, IMAGE_MAX_SIDE)
      if (current()) {
        keepImage(converted)
        change({ type: 'image', image: converted })
      } else {
        converted.dispose()
      }
    } catch (error) {
      devWarn('scan', `photo conversion failed: ${errorMessage(error)}`)
      guarded({ type: 'imageFailed' })
    }
  }
  try {
    await Promise.all([scan(), convert()])
  } finally {
    photo.dispose()
  }
}
