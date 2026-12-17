import type { Quad } from '@/scanner/tectonic/cv/cv'
import type { LatticeEstimate } from './estimateLattice'
import { HOLD_FRAMES, type LatticeTrack, NO_LATTICE, SWITCH_FRAMES, trackLattice } from './latticeTrack'

const quad: Quad = [
  { x: 0.2, y: 0.3 },
  { x: 0.8, y: 0.3 },
  { x: 0.8, y: 0.7 },
  { x: 0.2, y: 0.7 },
]

/** Even rows x cols lattice over `q` (axis-aligned), every crossing moved by `shift` in x. */
function estimate(rows: number, cols: number, q: Quad = quad, shift = 0): LatticeEstimate {
  const crossings = new Float32Array((rows + 1) * (cols + 1) * 2)
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const i = (r * (cols + 1) + c) * 2
      crossings[i] = q[0].x + ((q[1].x - q[0].x) * c) / cols + shift
      crossings[i + 1] = q[0].y + ((q[3].y - q[0].y) * r) / rows
    }
  return { rows, cols, crossings, confidence: 1 }
}

function run(frames: (LatticeEstimate | null)[], q: Quad = quad) {
  let track: LatticeTrack = NO_LATTICE
  let shown = null as ReturnType<typeof trackLattice>['shown']
  for (const e of frames) ({ track, shown } = trackLattice(track, e, q))
  return { track, shown }
}

it('shows a size only after SWITCH_FRAMES agreeing frames', () => {
  expect(run(Array.from({ length: SWITCH_FRAMES - 1 }, () => estimate(8, 5))).shown).toBeNull()
  const { shown } = run(Array.from({ length: SWITCH_FRAMES }, () => estimate(8, 5)))
  expect([shown!.rows, shown!.cols]).toEqual([8, 5])
  expect(shown!.crossings[0]).toBeCloseTo(0.2)
  expect(shown!.unit[shown!.unit.length - 1]).toBeCloseTo(1)
})

it('keeps the shown size through flicker and switches after SWITCH_FRAMES', () => {
  const steady = Array.from({ length: SWITCH_FRAMES }, () => estimate(8, 5))
  const flicker = [estimate(8, 6), estimate(8, 5), estimate(8, 6), null, estimate(8, 6)]
  expect(run([...steady, ...flicker]).shown!.cols).toBe(5)
  expect(run([...steady, ...Array.from({ length: SWITCH_FRAMES }, () => estimate(8, 6))]).shown!.cols).toBe(6)
})

it('smooths crossings and follows the quad without lag', () => {
  const steady = Array.from({ length: SWITCH_FRAMES }, () => estimate(8, 5))
  const jump = run([...steady, estimate(8, 5, quad, 0.06)]).shown!
  expect(jump.crossings[0]).toBeGreaterThan(0.2)
  expect(jump.crossings[0]).toBeLessThan(0.2 + 0.06 * 0.5)
  const moved: Quad = quad.map((p) => ({ x: p.x + 0.1, y: p.y })) as Quad
  // the estimate drops out while the quad moves: the remembered lattice rides on the new quad
  let { track } = run(steady)
  const { shown } = trackLattice(track, null, moved)
  expect(shown!.crossings[0]).toBeCloseTo(0.3)
  track = run([...steady, ...Array.from({ length: HOLD_FRAMES + 1 }, () => null)]).track
  expect(track.unit).toBeNull()
})

it('resets when the quad is lost', () => {
  const { track } = run(Array.from({ length: SWITCH_FRAMES }, () => estimate(8, 5)))
  expect(trackLattice(track, estimate(8, 5), null)).toEqual({ track: NO_LATTICE, shown: null })
})
