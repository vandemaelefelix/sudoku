/** @jest-environment node */
import type { Point } from './cv'
import { getPerspectiveTransform, invert3, multiply3, quadToQuad, transformPoints } from './homography'
import { type CvJs, loadOpencvJs } from './opencvJs.testkit'

let raw: CvJs
beforeAll(async () => {
  raw = (await loadOpencvJs()).raw
})

const src: Point[] = [
  { x: 103.7, y: 81.2 },
  { x: 517.25, y: 95.5 },
  { x: 540.1, y: 470.9 },
  { x: 88.4, y: 452.3 },
]
const dst: Point[] = [
  { x: 0, y: 0 },
  { x: 1599, y: 0 },
  { x: 1599, y: 1371 },
  { x: 0, y: 1371 },
]

/** The largest relative error (absolute for values near 0). Solvers differ in the last ~8 digits. */
function maxRelError(values: ArrayLike<number>, refs: ArrayLike<number>): number {
  let worst = 0
  for (let i = 0; i < refs.length; i++)
    worst = Math.max(worst, Math.abs(values[i]! - refs[i]!) / Math.max(1, Math.abs(refs[i]!)))
  return worst
}

describe('homography', () => {
  it('getPerspectiveTransform equals OpenCV (float32 points, LU)', () => {
    const a = raw.matFromArray(
      4,
      1,
      raw.CV_32FC2,
      src.flatMap((p) => [p.x, p.y]),
    )
    const b = raw.matFromArray(
      4,
      1,
      raw.CV_32FC2,
      dst.flatMap((p) => [p.x, p.y]),
    )
    const m = raw.getPerspectiveTransform(a, b)
    try {
      const ref = Array.from(m.data64F as Float64Array)
      const mine = getPerspectiveTransform(src, dst)!
      expect(maxRelError(mine, ref)).toBeLessThanOrEqual(1e-7)
    } finally {
      for (const x of [a, b, m]) x.delete()
    }
  })

  it('maps the corners, inverts, and agrees with quadToQuad', () => {
    const m = getPerspectiveTransform(src, dst)!
    transformPoints(m, src).forEach((p, i) => {
      expect(p.x).toBeCloseTo(dst[i]!.x, 2)
      expect(p.y).toBeCloseTo(dst[i]!.y, 2)
    })
    const back = invert3(m)!
    multiply3(back, m).forEach((v, i) => expect(v).toBeCloseTo([1, 0, 0, 0, 1, 0, 0, 0, 1][i]!, 9))
    const q = quadToQuad(src as never, dst as never)!
    expect(maxRelError(q, m)).toBeLessThanOrEqual(1e-6) // quadToQuad keeps float64 corners
    expect(getPerspectiveTransform([src[0]!, src[0]!, src[0]!, src[0]!], dst)).toBeNull()
    expect(invert3([1, 2, 3, 2, 4, 6, 0, 0, 1])).toBeNull()
  })
})
