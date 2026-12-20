/** @jest-environment node */
import type { Cv } from '@/scanner/tectonic/cv/cv'
import { loadOpencvJs } from '@/scanner/tectonic/cv/opencvJs.testkit'
import { rawToRgb } from './rawRgb'

let cv: Cv
beforeAll(async () => {
  cv = (await loadOpencvJs()).cv
})

// A 3 x 2 image. Pixel n has the colour (10n, 10n + 1, 10n + 2).
function raw(pixelFormat: string, order: [number, number, number, number], pad = 0) {
  const row = 3 * 4 + pad
  const bytes = new Uint8Array(row * 2).fill(99)
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 3; x++) {
      const n = y * 3 + x
      const rgba = [10 * n, 10 * n + 1, 10 * n + 2, 255]
      order.forEach((from, to) => (bytes[y * row + x * 4 + to] = rgba[from]!))
    }
  }
  return { buffer: bytes.buffer, width: 3, height: 2, pixelFormat }
}

const colours = (image: { data: Uint8Array }) => [...image.data]
const FULL = [0, 1, 2, 10, 11, 12, 20, 21, 22, 30, 31, 32, 40, 41, 42, 50, 51, 52]

it('turns RGBA into RGB natively', () => {
  const image = rawToRgb(cv, raw('RGBA', [0, 1, 2, 3]))
  expect(image).toMatchObject({ width: 3, height: 2, channels: 3 })
  expect(colours(image)).toEqual(FULL)
})

it('turns BGRA into RGB', () => {
  expect(colours(rawToRgb(cv, raw('BGRA', [2, 1, 0, 3])))).toEqual(FULL)
})

it('drops the padding at the end of a row', () => {
  expect(colours(rawToRgb(cv, raw('RGBX', [0, 1, 2, 3], 8)))).toEqual(FULL)
})

it('cuts a rectangle', () => {
  const image = rawToRgb(cv, raw('RGBA', [0, 1, 2, 3], 4), { x: 1, y: 1, width: 2, height: 1 })
  expect(image).toMatchObject({ width: 2, height: 1 })
  expect(colours(image)).toEqual([40, 41, 42, 50, 51, 52])
})

it('reads a format that has no native conversion, and cuts it', () => {
  const argb = rawToRgb(cv, raw('ARGB', [3, 0, 1, 2]), { x: 1, y: 0, width: 2, height: 2 })
  expect(colours(argb)).toEqual([10, 11, 12, 20, 21, 22, 40, 41, 42, 50, 51, 52])
})

it('throws for a buffer that does not hold the rows', () => {
  expect(() => rawToRgb(cv, { buffer: new ArrayBuffer(5), width: 3, height: 2, pixelFormat: 'RGBA' })).toThrow(
    'do not hold',
  )
})
