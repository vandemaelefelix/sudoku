import { cropRgb, type RawPixels, rowBytes, toRgb } from '@/scanner/pixels'
import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import type { Rect } from '@/utils/geometry.utils'

const NATIVE_ORDER: { [format: string]: 'rgba' | 'bgra' } = { RGBA: 'rgba', RGBX: 'rgba', BGRA: 'bgra', BGRX: 'bgra' }

/**
 * The pixels of `raw` inside `rect` (the whole image by default) as interleaved RGB. The conversion runs in OpenCV: the JS loop
 * of `toRgb` takes seconds on a 2000 px photo (Hermes has no JIT). A format without a native conversion takes the JS path.
 * Throws when the buffer does not hold the rows.
 */
export function rawToRgb(
  cv: Cv,
  raw: RawPixels,
  rect: Rect = { x: 0, y: 0, width: raw.width, height: raw.height },
): Img {
  'worklet'
  const order = NATIVE_ORDER[raw.pixelFormat]
  if (order === undefined) {
    return { data: cropRgb(toRgb(raw), raw.width, rect), width: rect.width, height: rect.height, channels: 3 }
  }
  const row = rowBytes(raw)
  const src = new Uint8Array(raw.buffer)
  let data = src
  if (row !== rect.width * 4 || rect.x !== 0 || rect.y !== 0 || rect.height !== raw.height) {
    data = new Uint8Array(rect.width * rect.height * 4)
    for (let y = 0; y < rect.height; y++) {
      const start = (rect.y + y) * row + rect.x * 4
      data.set(src.subarray(start, start + rect.width * 4), y * rect.width * 4)
    }
  }
  return cv.toRgb({ data, width: rect.width, height: rect.height, channels: 4 }, order)
}
