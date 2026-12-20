/** @jest-environment node */
/** The Cv ops added for speed, on opencv.js, against plain JS references. */
import type { Cv, Img } from './cv'
import { percentileNative, percentileU8, rowRuns } from './sample'
import { loadOpencvJs } from './opencvJs.testkit'

let cv: Cv
beforeAll(async () => {
  ;({ cv } = await loadOpencvJs())
})

const W = 37
const H = 23
const gray: Img = {
  data: Uint8Array.from({ length: W * H }, (_, i) => (i * 97 + (i >> 3) * 13) % 256),
  width: W,
  height: H,
  channels: 1,
}
const mask: Img = { data: gray.data.map((v) => (v > 128 ? 255 : 0)), width: W, height: H, channels: 1 }

describe('Cv ops on opencv.js', () => {
  it('toFloat / multiply / sqrt are float32 per element', () => {
    const f = cv.toFloat(mask, 1 / 255)
    expect(Array.from(f.data)).toEqual(Array.from(mask.data, (v) => Math.fround(v / 255)))
    const g = cv.toFloat(gray, 1 / 7)
    const p = cv.multiply(g, g)
    expect(Array.from(p.data)).toEqual(Array.from(g.data, (v) => Math.fround(v * v)))
    expect(Array.from(cv.sqrt(p).data)).toEqual(Array.from(p.data, (v) => Math.fround(Math.sqrt(v))))
  })

  it('and / channel / lut / toRgb', () => {
    expect(Array.from(cv.and(gray, mask).data)).toEqual(Array.from(gray.data, (v, i) => v & mask.data[i]!))
    const rgba: Img = {
      data: Uint8Array.from({ length: W * H * 4 }, (_, i) => (i * 31) % 256),
      width: W,
      height: H,
      channels: 4,
    }
    expect(Array.from(cv.channel(rgba, 2).data)).toEqual(Array.from({ length: W * H }, (_, i) => rgba.data[i * 4 + 2]!))
    const rgb = cv.toRgb(rgba, 'rgba')
    const bgr = cv.toRgb(rgba, 'bgra')
    for (let i = 0; i < W * H; i++) {
      expect([rgb.data[i * 3], rgb.data[i * 3 + 1], rgb.data[i * 3 + 2]]).toEqual([
        rgba.data[i * 4],
        rgba.data[i * 4 + 1],
        rgba.data[i * 4 + 2],
      ])
      expect([bgr.data[i * 3], bgr.data[i * 3 + 1], bgr.data[i * 3 + 2]]).toEqual([
        rgba.data[i * 4 + 2],
        rgba.data[i * 4 + 1],
        rgba.data[i * 4],
      ])
    }
    const table = Uint8Array.from({ length: 256 }, (_, v) => 255 - v)
    expect(Array.from(cv.lut(gray, table).data)).toEqual(Array.from(gray.data, (v) => 255 - v))
  })

  it('countAtMost / sums', () => {
    for (const t of [0, 1, 100, 254, 255]) expect(cv.countAtMost(gray, t)).toBe(gray.data.filter((v) => v <= t).length)
    const rows = Array.from({ length: H }, (_, y) => gray.data.slice(y * W, (y + 1) * W).reduce((a, b) => a + b, 0))
    const cols = Array.from({ length: W }, (_, x) =>
      Array.from({ length: H }, (_unused, y) => gray.data[y * W + x]!).reduce((a, b) => a + b, 0),
    )
    expect(Array.from(cv.sums(gray, 1))).toEqual(rows)
    expect(Array.from(cv.sums(gray, 0))).toEqual(cols)
  })
})

describe('helpers built on the ops', () => {
  it('percentileNative equals np.percentile; rowRuns lists the 255 runs', () => {
    for (const q of [0, 1, 2, 50, 85, 99, 100]) expect(percentileNative(cv, gray, q)).toBe(percentileU8(gray.data, q))
    const runs = rowRuns(mask)
    const back = new Uint8Array(W * H)
    for (let y = 0; y < H; y++)
      for (let k = runs.rowStart[y]!; k < runs.rowStart[y + 1]!; k++)
        back.fill(255, y * W + runs.x0[k]!, y * W + runs.x1[k]!)
    expect(Array.from(back)).toEqual(Array.from(mask.data))
  })
})
