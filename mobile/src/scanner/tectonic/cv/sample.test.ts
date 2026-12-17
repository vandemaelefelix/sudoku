/** @jest-environment node */
import type { Img, Point } from './cv'
import {
  arcLength,
  clipConvex,
  connectedComponents4,
  histogramPercentile,
  percentile,
  percentileU8,
  pointPolygonTest,
  polygonArea,
  remap,
  roundHalfEven,
} from './sample'
import { type CvJs, loadOpencvJs } from './opencvJs.testkit'

let raw: CvJs
beforeAll(async () => {
  raw = (await loadOpencvJs()).raw
})

/** Deterministic pseudo-random numbers in [0, 1). */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

function randomMask(width: number, height: number, density: number, seed: number): Img {
  const r = rng(seed)
  const data = new Uint8Array(width * height)
  for (let i = 0; i < data.length; i++) data[i] = r() < density ? 255 : 0
  return { data, width, height, channels: 1 }
}

function cvComponents(mask: Img) {
  const src = raw.matFromArray(mask.height, mask.width, raw.CV_8UC1, mask.data)
  const labels = new raw.Mat()
  const stats = new raw.Mat()
  const centroids = new raw.Mat()
  try {
    const count: number = raw.connectedComponentsWithStats(src, labels, stats, centroids, 4, raw.CV_32S)
    return {
      count,
      labels: new Int32Array(labels.data32S),
      stats: new Int32Array(stats.data32S),
      centroids: new Float64Array(centroids.data64F),
    }
  } finally {
    for (const m of [src, labels, stats, centroids]) m.delete()
  }
}

/** Mine and OpenCV's components as plain data. Centroids are rounded (NaN becomes null) so toEqual compares them. */
function components(mask: Img) {
  const summary = (c: { count: number; labels: Int32Array; stats: Int32Array; centroids: Float64Array }) => ({
    count: c.count,
    labels: Array.from(c.labels),
    stats: Array.from(c.stats),
    centroids: Array.from(c.centroids, (v) => (Number.isNaN(v) ? null : Number(v.toFixed(9)))),
  })
  return { mine: summary(connectedComponents4(mask)), ref: summary(cvComponents(mask)) }
}

describe('connectedComponents4 equals OpenCV connectedComponentsWithStats(..., 4)', () => {
  it('on random masks (diagonal-only contacts stay apart)', () => {
    for (const [w, h, d, seed] of [
      [1, 1, 1, 1],
      [7, 5, 0.5, 2],
      [64, 48, 0.45, 3],
      [301, 207, 0.6, 4],
      [500, 400, 0.3, 5],
    ] as const) {
      const { mine, ref } = components(randomMask(w, h, d, seed))
      expect(mine).toEqual(ref)
    }
  })

  it('on a U shape that merges late (label order = first pixel in raster order)', () => {
    const w = 12
    const rows = ['1..1..1.....', '1..1..1..11.', '1..1111..1..', '1111.....1..', '..........11']
    const data = new Uint8Array(rows.length * w)
    rows.forEach((row, y) => [...row].forEach((c, x) => (data[y * w + x] = c === '1' ? 255 : 0)))
    const { mine, ref } = components({ data, width: w, height: rows.length, channels: 1 })
    expect(mine).toEqual(ref)
  })
})

describe('remap equals cv.remap with float32 maps and BORDER_REPLICATE', () => {
  function cvRemap(image: Img, xs: number[], ys: number[], interp: number): number[] {
    const src = raw.matFromArray(image.height, image.width, raw.CV_8UC1, image.data)
    const mx = raw.matFromArray(1, xs.length, raw.CV_32FC1, xs)
    const my = raw.matFromArray(1, ys.length, raw.CV_32FC1, ys)
    const dst = new raw.Mat()
    try {
      raw.remap(src, dst, mx, my, interp, raw.BORDER_REPLICATE, new raw.Scalar())
      return Array.from(dst.data as Uint8Array)
    } finally {
      for (const m of [src, mx, my, dst]) m.delete()
    }
  }

  const image = randomMask(40, 30, 0.5, 9)
  image.data.forEach((_, i) => (image.data[i] = (i * 37 + (i % 7) * 11) & 255))
  const r = rng(11)
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i < 2000; i++) {
    xs.push(r() * 50 - 5)
    ys.push(r() * 40 - 5)
  }
  // exact halves and grid points
  for (let i = 0; i < 40; i++) {
    xs.push(i / 2, i + 0.5 / 32, -0.5, 39.5)
    ys.push(i / 4, 3, i / 2 - 0.5, 29.5)
  }

  it('linear (fixed point, 1/32 px)', () => {
    expect(Array.from(remap(image, xs, ys, 'linear'))).toEqual(cvRemap(image, xs, ys, raw.INTER_LINEAR))
  })

  it('nearest', () => {
    expect(Array.from(remap(image, xs, ys, 'nearest'))).toEqual(cvRemap(image, xs, ys, raw.INTER_NEAREST))
  })
})

describe('percentiles follow numpy (linear)', () => {
  it('matches numpy reference values', () => {
    // np.percentile([1, 2, 3, 4], 25) = 1.75; np.percentile(range(10), 85) = 7.65; np.percentile([5], 2) = 5
    expect(percentile([4, 1, 3, 2], 25)).toBe(1.75)
    expect(percentile([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 85)).toBeCloseTo(7.65, 12)
    expect(percentile([5], 2)).toBe(5)
    expect(percentile([3, 1], 100)).toBe(3)
    expect(percentile([3, 1], 0)).toBe(1)
    expect(percentile([], 50)).toBeNaN()
  })

  it('histogram and uint8 forms equal the sorting form', () => {
    const r = rng(5)
    const data = new Uint8Array(1001)
    data.forEach((_, i) => (data[i] = Math.floor(r() * 256)))
    const mask = new Uint8Array(1001).map((_, i) => (i % 3 === 0 ? 1 : 0))
    for (const q of [0, 2, 25, 50, 85, 90, 95, 100]) {
      expect(percentileU8(data, q)).toBe(percentile(data, q))
      expect(percentileU8(data, q, mask)).toBe(
        percentile(
          data.filter((_, i) => i % 3 === 0),
          q,
        ),
      )
    }
    expect(histogramPercentile([0, 2, 0, 1], 50)).toBe(1)
  })
})

describe('rounding and polygons equal OpenCV', () => {
  const mat = (pts: Point[], type = raw.CV_32SC2) =>
    raw.matFromArray(
      pts.length,
      1,
      type,
      pts.flatMap((p) => [p.x, p.y]),
    )

  it('rounds half to even', () => {
    expect([0.5, 1.5, 2.5, -0.5, -1.5, 2.4, -2.6].map(roundHalfEven)).toEqual([0, 2, 2, -0, -2, 2, -3])
  })

  const poly: Point[] = [
    { x: 3, y: 1 },
    { x: 40, y: 5 },
    { x: 37, y: 33 },
    { x: 20, y: 20 },
    { x: 2, y: 30 },
  ]

  it('polygonArea and arcLength', () => {
    const m = mat(poly)
    try {
      expect(polygonArea(poly)).toBe(raw.contourArea(m, false))
      expect(polygonArea(poly, true)).toBe(raw.contourArea(m, true))
      expect(arcLength(poly, true)).toBeCloseTo(raw.arcLength(m, true), 9)
      expect(arcLength(poly, false)).toBeCloseTo(raw.arcLength(m, false), 9)
    } finally {
      m.delete()
    }
  })

  it('pointPolygonTest', () => {
    const m = mat(poly)
    try {
      const r = rng(3)
      const points: Point[] = [
        { x: 3, y: 1 },
        { x: 20, y: 20 },
        { x: 21.5, y: 3 },
        { x: 2, y: 15.5 },
        { x: 39, y: 19 },
      ]
      for (let i = 0; i < 500; i++) points.push({ x: Math.floor(r() * 90) / 2, y: Math.floor(r() * 70) / 2 })
      for (const p of points)
        expect([p, pointPolygonTest(poly, p)]).toEqual([p, raw.pointPolygonTest(m, new raw.Point(p.x, p.y), false)])
    } finally {
      m.delete()
    }
  })

  it('clipConvex area equals intersectConvexConvex', () => {
    const a: Point[] = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 12, y: 9 },
      { x: 0, y: 10 },
    ]
    const b: Point[] = [
      { x: 5.5, y: -3 },
      { x: 15, y: 4 },
      { x: 6, y: 14.25 },
      { x: 2, y: 6 },
    ]
    const far: Point[] = [
      { x: 50, y: 50 },
      { x: 60, y: 50 },
      { x: 60, y: 60 },
    ]
    const ma = mat(a, raw.CV_32FC2)
    const mb = mat(b, raw.CV_32FC2)
    const mf = mat(far, raw.CV_32FC2)
    const out = new raw.Mat()
    try {
      expect(clipConvex(a, b).area).toBeCloseTo(raw.intersectConvexConvex(ma, mb, out, true), 3)
      expect(clipConvex([...b].reverse(), a).area).toBeCloseTo(raw.intersectConvexConvex(mb, ma, out, true), 3)
      expect(clipConvex(a, far)).toEqual({ polygon: [], area: 0 })
      expect(clipConvex(a, a).area).toBeCloseTo(polygonArea(a), 9)
    } finally {
      for (const m of [ma, mb, mf, out]) m.delete()
    }
  })
})
