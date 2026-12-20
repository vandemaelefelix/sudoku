/**
 * Behaviour every Cv adapter must show, on small synthetic images. Run with an adapter: `describeCvContract('opencv.js', getCv)`.
 * (fastOpencv cannot run in Jest; it is held to the same interface by the type checker.)
 */
import type { Cv, Img, ImgF, Point } from './cv'
import { img } from './cv'

const cornerKeys = (pts: Point[]) => pts.map((p) => `${p.x},${p.y}`).sort()

function rect(width: number, height: number, x0: number, y0: number, x1: number, y1: number, on = 255, off = 0): Img {
  const out = img(width, height, 1, off)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.data[y * width + x] = on
  return out
}

const count = (image: Img, v = 255) => image.data.reduce((n, p) => n + (p === v ? 1 : 0), 0)
const at = (image: Img, x: number, y: number, c = 0) => image.data[(y * image.width + x) * image.channels + c]
const pixel = (r: number, g: number, b: number): Img => ({
  data: new Uint8Array([r, g, b]),
  width: 1,
  height: 1,
  channels: 3,
})

export function describeCvContract(name: string, getCv: () => Cv): void {
  describe(`Cv contract: ${name}`, () => {
    let cv: Cv
    beforeAll(() => {
      cv = getCv()
    })

    it('reads the channels in red, green, blue order, not blue first', () => {
      expect(cv.gray(pixel(255, 0, 0)).data[0]).toBe(76)
      expect(cv.gray(pixel(0, 0, 255)).data[0]).toBe(29)
      expect(cv.gray({ data: new Uint8Array([255, 0, 0, 7]), width: 1, height: 1, channels: 4 }).data[0]).toBe(76)
      expect(Array.from(cv.hsv(pixel(255, 0, 0)).data)).toEqual([0, 255, 255])
      expect(Array.from(cv.hsv(pixel(0, 0, 255)).data)).toEqual([120, 255, 255])
      expect(Array.from(cv.lab(pixel(255, 255, 255)).data)).toEqual([255, 128, 128])
      expect(cv.lab(pixel(255, 0, 0)).data[1]).toBeGreaterThan(200)
    })

    it('blurs uint8 and float32 images and keeps the type and shape', () => {
      const flat = img(9, 7, 3, 100)
      const g = cv.gaussianBlur(flat, 5, 0)
      expect([g.width, g.height, g.channels]).toEqual([9, 7, 3])
      expect(g.data.every((v) => v === 100)).toBe(true)
      const dot = rect(9, 9, 4, 4, 4, 4, 255)
      const blurred = cv.gaussianBlur(dot, 0, 1.5)
      expect(at(blurred, 4, 4)).toBeLessThan(255)
      expect(at(blurred, 3, 4)).toBe(at(blurred, 5, 4))
      const f: ImgF = { data: new Float32Array([0, 0, 0.9, 0, 0]), width: 5, height: 1, channels: 1 }
      const box = cv.boxBlur(f, 3, 1)
      expect(box.data).toBeInstanceOf(Float32Array)
      expect(box.data[1]).toBeCloseTo(0.3, 6)
      expect(box.data[0]).toBeCloseTo(0, 6)
      const fg = cv.gaussianBlur(f, 0, 2)
      expect(fg.data).toBeInstanceOf(Float32Array)
      expect(fg.data[1]).toBeCloseTo(fg.data[3]!, 6)
    })

    it('resizes to a size or by factors', () => {
      const src = rect(10, 8, 0, 0, 5, 7, 200, 0)
      expect([
        cv.resize(src, { width: 5, height: 4 }, 'area').width,
        cv.resize(src, { width: 5, height: 4 }, 'area').height,
      ]).toEqual([5, 4])
      const half = cv.resize(src, { fx: 0.5, fy: 0.5 }, 'area')
      expect([half.width, half.height]).toEqual([5, 4])
      expect(at(half, 0, 0)).toBe(200)
      expect(at(half, 4, 0)).toBe(0)
      const up = cv.resize(half, { width: 10, height: 8 }, 'nearest')
      expect(Array.from(up.data)).toEqual(Array.from(src.data))
      const f: ImgF = { data: new Float32Array([0, 1]), width: 2, height: 1, channels: 1 }
      expect(cv.resize(f, { width: 4, height: 1 }, 'linear').data).toBeInstanceOf(Float32Array)
    })

    it('thresholds: adaptive marks dark ink, binary and inverse', () => {
      const page = rect(40, 40, 18, 0, 20, 39, 30, 220) // a dark vertical line on paper
      const ink = cv.adaptiveThreshold(page, 11, 2)
      expect(ink.channels).toBe(1)
      expect(at(ink, 19, 20)).toBe(255)
      expect(at(ink, 5, 20)).toBe(0)
      const t = cv.threshold(page, 64)
      expect([at(t, 19, 5), at(t, 0, 5)]).toEqual([0, 255])
      const ti = cv.threshold(page, 64, true)
      expect([at(ti, 19, 5), at(ti, 0, 5)]).toEqual([255, 0])
    })

    it('warps with a 3x3 matrix (source -> destination)', () => {
      const src = rect(20, 20, 5, 5, 9, 9)
      const same = cv.warpPerspective(src, [1, 0, 0, 0, 1, 0, 0, 0, 1], 20, 20)
      expect(Array.from(same.data)).toEqual(Array.from(src.data))
      const moved = cv.warpPerspective(src, [1, 0, 3, 0, 1, 2, 0, 0, 1], 20, 20)
      expect(at(moved, 8, 7)).toBe(255)
      expect(at(moved, 7, 7)).toBe(0)
      const bordered = cv.warpPerspective(img(4, 4, 1, 50), [1, 0, 10, 0, 1, 0, 0, 0, 1], 4, 4, { value: 9 })
      expect(at(bordered, 0, 0)).toBe(9)
      const replicated = cv.warpPerspective(img(4, 4, 1, 50), [1, 0, 10, 0, 1, 0, 0, 0, 1], 4, 4, {
        border: 'replicate',
      })
      expect(at(replicated, 0, 0)).toBe(50)
    })

    it('does morphology with rect and custom kernels', () => {
      const src = rect(20, 20, 5, 5, 11, 11)
      src.data[2 * 20 + 2] = 255 // a lone dot
      const opened = cv.morphOpen(src, { width: 3, height: 3 })
      expect(at(opened, 2, 2)).toBe(0)
      expect(count(opened)).toBe(49)
      const holed = rect(20, 20, 5, 5, 11, 11)
      holed.data[8 * 20 + 8] = 0
      expect(at(cv.morphClose(holed, { width: 3, height: 3 }), 8, 8)).toBe(255)
      expect(count(cv.dilate(rect(20, 20, 8, 8, 8, 8), { width: 3, height: 1 }))).toBe(3)
      // np.ones((1, 5)): width 5, height 1. A vertical kernel keeps only the vertical line.
      const cross = img(15, 15)
      for (let i = 0; i < 15; i++) {
        cross.data[7 * 15 + i] = 255
        cross.data[i * 15 + 3] = 255
      }
      const vertical = cv.morphOpen(cross, { width: 1, height: 9, data: new Uint8Array(9).fill(1) })
      expect(count(vertical)).toBe(15)
      expect(at(vertical, 3, 0)).toBe(255)
    })

    it('combines masks with or / not', () => {
      const a = rect(6, 6, 0, 0, 2, 5)
      const b = rect(6, 6, 2, 0, 5, 1)
      expect(count(cv.or(a, b))).toBe(18 + 8 - 2)
      expect(count(cv.not(a))).toBe(18)
      expect(at(cv.not(img(1, 1, 1, 30)), 0, 0)).toBe(225)
    })

    it('finds contours (list and external) with simple chains', () => {
      const ring = rect(30, 30, 5, 5, 24, 24)
      for (let y = 10; y <= 19; y++) for (let x = 10; x <= 19; x++) ring.data[y * 30 + x] = 0
      const external = cv.findContours(ring, 'external')
      expect(external).toHaveLength(1)
      expect(cornerKeys(external[0]!)).toEqual(['24,24', '24,5', '5,24', '5,5'])
      expect(cv.findContours(ring, 'list')).toHaveLength(2)
      expect(cv.findContours(img(5, 5), 'list')).toEqual([])
    })

    it('approximates, hulls and tests polygons on integer points', () => {
      const square: Point[] = [
        { x: 0, y: 0 },
        { x: 5, y: 1 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ]
      expect(cv.approxPolyDP(square, 2, true)).toHaveLength(4)
      expect(cv.approxPolyDP(square, 0.1, true)).toHaveLength(5)
      const hull = cv.convexHull([...square, { x: 5, y: 5 }])
      expect(hull).toHaveLength(4)
      expect(cv.isContourConvex(hull)).toBe(true)
      expect(
        cv.isContourConvex([
          { x: 0, y: 0 },
          { x: 5, y: 4 },
          { x: 10, y: 0 },
          { x: 10, y: 10 },
          { x: 0, y: 10 },
        ]),
      ).toBe(false)
      // rounding is half-to-even, like numpy / cvRound
      expect(
        cv.convexHull([
          { x: 0.5, y: 0 },
          { x: 10, y: 0 },
          { x: 2.5, y: 10 },
        ]),
      ).toEqual(
        expect.arrayContaining([
          { x: 0, y: 0 },
          { x: 2, y: 10 },
        ]),
      )
    })

    it('fills polygons into a new mask', () => {
      const mask = cv.fillPoly(
        20,
        10,
        [
          [
            { x: 2, y: 2 },
            { x: 6, y: 2 },
            { x: 6, y: 5 },
            { x: 2, y: 5 },
          ],
        ],
        1,
      )
      expect([mask.width, mask.height, mask.channels]).toEqual([20, 10, 1])
      expect(count(mask, 1)).toBe(20)
      expect(count(cv.fillPoly(5, 5, []))).toBe(0)
    })
  })
}
