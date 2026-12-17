/**
 * Pure-TS image and polygon helpers for what react-native-fast-opencv 1.0.1 lacks or gets wrong: remap, 4-connected labeling,
 * pointPolygonTest, intersectConvexConvex, plus numpy percentiles and rounding. Each mirrors the OpenCV / numpy result (checked
 * against opencv.js in test/cv). Plain data only, so every function runs in a worklet.
 */
import type { Cv, Img, Point } from './cv'

/** numpy `round` / OpenCV `cvRound`: halves go to the even neighbour. */
export function roundHalfEven(v: number): number {
  'worklet'
  const r = Math.round(v)
  return r - v === 0.5 && r % 2 !== 0 ? r - 1 : r
}

// ---------------------------------------------------------------------------------------------------------------- remap

/**
 * cv2.remap(img, xs, ys, INTER_LINEAR or INTER_NEAREST, borderMode=BORDER_REPLICATE) with float32 maps, for n points.
 * Returns n * channels uint8 values. Linear copies OpenCV's fixed point: coordinates snap to 1/32 px, weights are integers,
 * so the result is the same integer OpenCV gives (not a float bilinear value).
 */
export function remap(
  image: Img,
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  interp: 'linear' | 'nearest' = 'linear',
): Uint8Array {
  'worklet'
  const { data, width: w, height: h, channels: ch } = image
  const n = xs.length
  const result = new Uint8Array(n * ch)
  const fround = Math.fround
  const round = Math.round
  for (let i = 0; i < n; i++) {
    const x = fround(xs[i]!)
    const y = fround(ys[i]!)
    if (interp === 'linear') {
      // Fast path (same integers): roundHalfEven, floor and clamps inlined; int32 bit ops for the 1/32 px split
      const u = x * 32
      const v = y * 32
      if (u > -1e9 && u < 1e9 && v > -1e9 && v < 1e9) {
        let X = round(u)
        if (X - u === 0.5 && (X & 1) !== 0) X -= 1
        let Y = round(v)
        if (Y - v === 0.5 && (Y & 1) !== 0) Y -= 1
        const sx = X >> 5
        const sy = Y >> 5
        const fx = X & 31
        const fy = Y & 31
        const x0 = sx < 0 ? 0 : sx > w - 1 ? w - 1 : sx
        const x1 = sx + 1 < 0 ? 0 : sx + 1 > w - 1 ? w - 1 : sx + 1
        const y0 = sy < 0 ? 0 : sy > h - 1 ? h - 1 : sy
        const y1 = sy + 1 < 0 ? 0 : sy + 1 > h - 1 ? h - 1 : sy + 1
        const w00 = (32 - fx) * (32 - fy)
        const w01 = fx * (32 - fy)
        const w10 = (32 - fx) * fy
        const w11 = fx * fy
        const p00 = (y0 * w + x0) * ch
        const p01 = (y0 * w + x1) * ch
        const p10 = (y1 * w + x0) * ch
        const p11 = (y1 * w + x1) * ch
        for (let c = 0; c < ch; c++) {
          result[i * ch + c] =
            (data[p00 + c]! * w00 + data[p01 + c]! * w01 + data[p10 + c]! * w10 + data[p11 + c]! * w11 + 512) >> 10
        }
        continue
      }
    }
    if (interp === 'nearest') {
      const sx = Math.min(Math.max(roundHalfEven(x), 0), w - 1)
      const sy = Math.min(Math.max(roundHalfEven(y), 0), h - 1)
      for (let c = 0; c < ch; c++) result[i * ch + c] = data[(sy * w + sx) * ch + c]!
      continue
    }
    const X = roundHalfEven(x * 32)
    const Y = roundHalfEven(y * 32)
    const sx = Math.floor(X / 32)
    const sy = Math.floor(Y / 32)
    const fx = X - sx * 32
    const fy = Y - sy * 32
    const x0 = Math.min(Math.max(sx, 0), w - 1)
    const x1 = Math.min(Math.max(sx + 1, 0), w - 1)
    const y0 = Math.min(Math.max(sy, 0), h - 1)
    const y1 = Math.min(Math.max(sy + 1, 0), h - 1)
    const w00 = (32 - fx) * (32 - fy)
    const w01 = fx * (32 - fy)
    const w10 = (32 - fx) * fy
    const w11 = fx * fy
    for (let c = 0; c < ch; c++) {
      const v =
        data[(y0 * w + x0) * ch + c]! * w00 +
        data[(y0 * w + x1) * ch + c]! * w01 +
        data[(y1 * w + x0) * ch + c]! * w10 +
        data[(y1 * w + x1) * ch + c]! * w11
      // OpenCV: weights * 32 (scale 2^15), then (sum + 2^14) >> 15; the same as (sum + 512) >> 10 here.
      result[i * ch + c] = (v + 512) >> 10
    }
  }
  return result
}

// ----------------------------------------------------------------------------------------------------------- percentiles

/** numpy's default ('linear') interpolation between the sorted values `lo` and `hi` at fraction t (numpy's _lerp). */
function lerp(lo: number, hi: number, t: number): number {
  'worklet'
  const d = hi - lo
  return t >= 0.5 ? hi - d * (1 - t) : lo + d * t
}

/** numpy's virtual index for np.percentile(..., method='linear'), as [previous index, fraction]. */
function virtualIndex(n: number, q: number): [number, number] {
  'worklet'
  const quantile = q / 100
  const v = n * quantile + (1 + quantile * -1) - 1
  const lo = Math.floor(v)
  return [lo, v - lo]
}

/** np.percentile of values already sorted ascending (several percentiles of one array: sort once). */
export function percentileOfSorted(sorted: ArrayLike<number>, q: number): number {
  'worklet'
  const n = sorted.length
  if (n === 0) return NaN
  const [lo, t] = virtualIndex(n, q)
  const a = sorted[Math.min(Math.max(lo, 0), n - 1)]!
  const b = sorted[Math.min(Math.max(lo + 1, 0), n - 1)]!
  return lerp(a, b, t)
}

/** np.percentile(values, q). Sorts a copy. NaN for no values (defined below percentileOfSorted: a worklet captures what it calls). */
export function percentile(values: ArrayLike<number>, q: number): number {
  'worklet'
  if (values.length === 0) return NaN
  return percentileOfSorted(Float64Array.from(values).sort(), q)
}

/** np.percentile of integer values given as a histogram (hist[v] = count of value v). NaN for no values. */
export function histogramPercentile(hist: ArrayLike<number>, q: number): number {
  'worklet'
  let n = 0
  for (let v = 0; v < hist.length; v++) n += hist[v]!
  if (n === 0) return NaN
  const [lo, t] = virtualIndex(n, q)
  const kLo = Math.min(Math.max(lo, 0), n - 1)
  const kHi = Math.min(Math.max(lo + 1, 0), n - 1)
  let a = -1
  let b = -1
  let seen = 0
  for (let v = 0; v < hist.length && b < 0; v++) {
    seen += hist[v]!
    if (a < 0 && seen > kLo) a = v
    if (seen > kHi) b = v
  }
  return lerp(a, b, t)
}

/** np.percentile(data[mask > 0], q) for uint8 data, in one pass (no sort). `mask` has one value per element of `data`. */
export function percentileU8(data: Uint8Array, q: number, mask?: Uint8Array): number {
  'worklet'
  const hist = new Float64Array(256)
  if (mask) {
    for (let i = 0; i < data.length; i++) if (mask[i] !== 0) hist[data[i]!] = hist[data[i]!]! + 1
  } else {
    for (let i = 0; i < data.length; i++) hist[data[i]!] = hist[data[i]!]! + 1
  }
  return histogramPercentile(hist, q)
}

// ------------------------------------------------------------------------------------------------- connected components

export const CC_LEFT = 0
export const CC_TOP = 1
export const CC_WIDTH = 2
export const CC_HEIGHT = 3
export const CC_AREA = 4

export type Components = {
  /** Labels including the background label 0. */
  count: number
  /** width*height, 0 = background (zero pixels). */
  labels: Int32Array
  /** count*5: left, top, width, height, area (index with CC_*). Row 0 describes the background. */
  stats: Int32Array
  /** count*2: x, y. */
  centroids: Float64Array
  /** Foreground runs, 4 per run: y, x0, x1 (exclusive), label; raster order. */
  runs?: Int32Array
}

/**
 * cv2.connectedComponentsWithStats(mask, connectivity=4) (fast-opencv's has no connectivity argument and gives 8). Nonzero
 * pixels are foreground; labels are numbered in raster order of each component's first pixel, like OpenCV.
 * Works on horizontal runs (per-pixel JS is slow on the worklet runtime): a run's end is found with the native
 * `indexOf(0)`, labels are written with `fill`, stats are summed per run. `runs` lists every foreground run as
 * (y, x0, x1 exclusive, label), in raster order.
 */
export function connectedComponents4(mask: Img): Components {
  'worklet'
  const { data, width: w, height: h, channels } = mask
  if (channels !== 1) throw new Error('connectedComponents4: 1 channel only')
  // 1. runs + provisional labels (union-find over runs that share a column with a run in the row above)
  let cap = 1024
  let runs = new Int32Array(cap * 4)
  let n = 0
  const parent: number[] = [0]
  const find = (a: number): number => {
    while (parent[a]! !== a) {
      parent[a] = parent[parent[a]!]!
      a = parent[a]!
    }
    return a
  }
  // background (zero pixels) bbox and sums, from the gaps between runs
  let bgLeft = w
  let bgTop = h
  let bgRight = -1
  let bgBottom = -1
  let bgArea = 0
  let bgSumX = 0
  let bgSumY = 0
  const gap = (y: number, x0: number, x1: number) => {
    if (x1 <= x0) return
    if (x0 < bgLeft) bgLeft = x0
    if (x1 - 1 > bgRight) bgRight = x1 - 1
    if (y < bgTop) bgTop = y
    if (y > bgBottom) bgBottom = y
    const len = x1 - x0
    bgArea += len
    bgSumX += ((x0 + x1 - 1) * len) / 2
    bgSumY += y * len
  }
  let prevStart = 0 // run index range of the row above
  let prevEnd = 0
  for (let y = 0; y < h; y++) {
    const row = data.subarray(y * w, (y + 1) * w)
    const rowStart = n
    let p = prevStart
    let x = 0
    while (x < w) {
      let s = x
      while (s < w && row[s] === 0) s++ // zero runs are short (lines); nonzero runs are skipped natively below
      gap(y, x, s)
      if (s >= w) break
      let e = row.indexOf(0, s)
      if (e < 0) e = w
      // overlapping runs above: [s, e) and [a, b) share a column when a < e && s < b
      while (p < prevEnd && runs[p * 4 + 2]! <= s) p++
      let label = 0
      for (let q = p; q < prevEnd && runs[q * 4 + 1]! < e; q++) {
        const r = find(runs[q * 4 + 3]!)
        if (label === 0) label = r
        else if (r !== label) {
          const root = Math.min(r, label)
          parent[r] = root
          parent[label] = root
          label = root
        }
      }
      if (label === 0) {
        label = parent.length
        parent.push(label)
      }
      if (n === cap) {
        cap *= 2
        const grown = new Int32Array(cap * 4)
        grown.set(runs)
        runs = grown
      }
      runs[n * 4] = y
      runs[n * 4 + 1] = s
      runs[n * 4 + 2] = e
      runs[n * 4 + 3] = label
      n++
      x = e
    }
    prevStart = rowStart
    prevEnd = n
  }
  // 2. roots are each set's smallest provisional label, i.e. its first run in raster order: number them in that order
  const final = new Int32Array(parent.length)
  let count = 1
  for (let q = 1; q < parent.length; q++) {
    const root = find(q)
    final[q] = root === q ? count++ : final[root]!
  }
  // 3. labels and stats per run
  const labels = new Int32Array(w * h)
  const stats = new Int32Array(count * 5)
  const sums = new Float64Array(count * 2)
  for (let l = 1; l < count; l++) {
    stats[l * 5 + CC_LEFT] = w
    stats[l * 5 + CC_TOP] = h
    stats[l * 5 + CC_WIDTH] = -1 // right edge while summing
    stats[l * 5 + CC_HEIGHT] = -1 // bottom edge while summing
  }
  for (let q = 0; q < n; q++) {
    const y = runs[q * 4]!
    const s = runs[q * 4 + 1]!
    const e = runs[q * 4 + 2]!
    const l = final[runs[q * 4 + 3]!]!
    runs[q * 4 + 3] = l
    labels.fill(l, y * w + s, y * w + e)
    const k = l * 5
    if (s < stats[k + CC_LEFT]!) stats[k + CC_LEFT] = s
    if (y < stats[k + CC_TOP]!) stats[k + CC_TOP] = y
    if (e - 1 > stats[k + CC_WIDTH]!) stats[k + CC_WIDTH] = e - 1
    if (y > stats[k + CC_HEIGHT]!) stats[k + CC_HEIGHT] = y
    const len = e - s
    stats[k + CC_AREA] = stats[k + CC_AREA]! + len
    sums[l * 2] = sums[l * 2]! + ((s + e - 1) * len) / 2
    sums[l * 2 + 1] = sums[l * 2 + 1]! + y * len
  }
  stats[CC_LEFT] = bgLeft
  stats[CC_TOP] = bgTop
  stats[CC_WIDTH] = bgRight
  stats[CC_HEIGHT] = bgBottom
  stats[CC_AREA] = bgArea
  sums[0] = bgSumX
  sums[1] = bgSumY
  const centroids = new Float64Array(count * 2)
  for (let l = 0; l < count; l++) {
    const k = l * 5
    if (stats[k + CC_AREA] === 0) {
      // only label 0 can be empty (a mask with no zero pixel); OpenCV then reports these values
      stats.set([-1, 2147483647, 0, 0, 0], k)
      centroids[l * 2] = NaN
      centroids[l * 2 + 1] = NaN
      continue
    }
    stats[k + CC_WIDTH] = stats[k + CC_WIDTH]! - stats[k + CC_LEFT]! + 1
    stats[k + CC_HEIGHT] = stats[k + CC_HEIGHT]! - stats[k + CC_TOP]! + 1
    centroids[l * 2] = sums[l * 2]! / stats[k + CC_AREA]!
    centroids[l * 2 + 1] = sums[l * 2 + 1]! / stats[k + CC_AREA]!
  }
  return { count, labels, stats, centroids, runs: runs.subarray(0, n * 4) }
}

// -------------------------------------------------------------------------------------------------------------- polygons

/** cv2.contourArea(points, oriented). Shoelace in double, like OpenCV. */
export function polygonArea(points: Point[], oriented = false): number {
  'worklet'
  const n = points.length
  if (n < 3) return 0
  let a = 0
  let prev = points[n - 1]!
  for (const p of points) {
    a += prev.x * p.y - prev.y * p.x
    prev = p
  }
  a *= 0.5
  return oriented ? a : Math.abs(a)
}

/** cv2.arcLength(points, closed) (float32 segment lengths summed in double, like OpenCV for integer points). */
export function arcLength(points: Point[], closed: boolean): number {
  'worklet'
  const n = points.length
  if (n < 2) return 0
  let total = 0
  let prev = closed ? points[n - 1]! : points[0]!
  for (let i = closed ? 0 : 1; i < n; i++) {
    const p = points[i]!
    const dx = Math.fround(p.x - prev.x)
    const dy = Math.fround(p.y - prev.y)
    total += Math.fround(Math.sqrt(Math.fround(dx * dx + dy * dy)))
    prev = p
  }
  return total
}

/** cv2.pointPolygonTest(polygon, point, measureDist=False): 1 inside, -1 outside, 0 on an edge. */
export function pointPolygonTest(polygon: Point[], point: Point): -1 | 0 | 1 {
  'worklet'
  const n = polygon.length
  if (n === 0) return -1
  // OpenCV takes the point as Point2f.
  const px = Math.fround(point.x)
  const py = Math.fround(point.y)
  let counter = 0
  let v = polygon[n - 1]!
  for (let i = 0; i < n; i++) {
    const v0 = v
    v = polygon[i]!
    if ((v0.y <= py && v.y <= py) || (v0.y > py && v.y > py) || (v0.x < px && v.x < px)) {
      if (py === v.y && (px === v.x || (py === v0.y && ((v0.x <= px && px <= v.x) || (v.x <= px && px <= v0.x)))))
        return 0
      continue
    }
    let dist = (py - v0.y) * (v.x - v0.x) - (px - v0.x) * (v.y - v0.y)
    if (dist === 0) return 0
    if (v.y < v0.y) dist = -dist
    if (dist > 0) counter++
  }
  return counter % 2 === 0 ? -1 : 1
}

/**
 * The intersection of two convex polygons (cv2.intersectConvexConvex): Sutherland-Hodgman clipping of `subject` by `clip`.
 * Either orientation. Returns the polygon (may be empty) and its area.
 */
export function clipConvex(subject: Point[], clip: Point[]): { polygon: Point[]; area: number } {
  'worklet'
  if (subject.length < 3 || clip.length < 3) return { polygon: [], area: 0 }
  const sign = polygonArea(clip, true) >= 0 ? 1 : -1
  let output = subject
  for (let i = 0; i < clip.length && output.length > 0; i++) {
    const a = clip[i]!
    const b = clip[(i + 1) % clip.length]!
    const side = (p: Point) => sign * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))
    const input = output
    output = []
    for (let j = 0; j < input.length; j++) {
      const p = input[j]!
      const q = input[(j + 1) % input.length]!
      const sp = side(p)
      const sq = side(q)
      if (sp >= 0) output.push(p)
      if (sp >= 0 !== sq >= 0) {
        const t = sp / (sp - sq)
        output.push({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) })
      }
    }
  }
  return { polygon: output, area: polygonArea(output) }
}

// ------------------------------------------------------------------------------------------------------------- speed

/** The nonzero runs of each row of a 1-channel mask: row y's runs are x0[k]..x1[k] (exclusive) for k in rowStart[y]..rowStart[y+1]. */
export type RowRuns = { rowStart: Int32Array; x0: Int32Array; x1: Int32Array }

/** RowRuns of a 0/255 mask (both run ends found with the native indexOf, no JS pass over the pixels). */
export function rowRuns(mask: Img): RowRuns {
  'worklet'
  const { data, width: w, height: h } = mask
  const rowStart = new Int32Array(h + 1)
  let cap = 1024
  let x0 = new Int32Array(cap)
  let x1 = new Int32Array(cap)
  let n = 0
  for (let y = 0; y < h; y++) {
    rowStart[y] = n
    const row = data.subarray(y * w, (y + 1) * w)
    let x = 0
    while (x < w) {
      x = row.indexOf(255, x)
      if (x < 0) break
      let e = row.indexOf(0, x)
      if (e < 0) e = w
      if (n === cap) {
        cap *= 2
        const a = new Int32Array(cap)
        a.set(x0)
        x0 = a
        const b = new Int32Array(cap)
        b.set(x1)
        x1 = b
      }
      x0[n] = x
      x1[n] = e
      n++
      x = e
    }
  }
  rowStart[h] = n
  return { rowStart, x0: x0.subarray(0, n), x1: x1.subarray(0, n) }
}

/**
 * np.percentile(img, q) of a 1-channel uint8 image without a JS pass over its pixels: the two order statistics numpy interpolates
 * between are found by binary search on the native `countAtMost`.
 */
export function percentileNative(cv: Cv, image: Img, q: number, zeros?: number): number {
  'worklet'
  // zeros: that many 0 pixels are padding, not samples (a masked-out area set to 0); they are left out of the percentile
  const skip = zeros ?? 0
  const n = image.width * image.height - skip
  if (n <= 0) return NaN
  const [lo, t] = virtualIndex(n, q)
  const kLo = Math.min(Math.max(lo, 0), n - 1)
  const kHi = Math.min(Math.max(lo + 1, 0), n - 1)
  // smallest value v with more than k samples <= v, searched in [from, 255]
  const valueAt = (k: number, from: number) => {
    let a = from
    let b = 255
    while (a < b) {
      const m = (a + b) >> 1
      if (cv.countAtMost(image, m) - skip > k) b = m
      else a = m + 1
    }
    return a
  }
  const a = valueAt(kLo, 0)
  const b = kHi === kLo || cv.countAtMost(image, a) - skip > kHi ? a : valueAt(kHi, a + 1)
  return lerp(a, b, t)
}

/**
 * max(level, np.percentile(img, q)): one `countAtMost` settles the usual case. When more than kHi + 1 samples are <= level,
 * both order statistics numpy interpolates between are <= level, so the percentile is too and the answer is `level`.
 */
export function percentileAtLeast(cv: Cv, image: Img, q: number, level: number): number {
  'worklet'
  const n = image.width * image.height
  if (n <= 0) return level
  const [lo] = virtualIndex(n, q)
  const kHi = Math.min(Math.max(lo + 1, 0), n - 1)
  if (cv.countAtMost(image, Math.floor(level)) > kHi) return level
  return Math.max(level, percentileNative(cv, image, q))
}
