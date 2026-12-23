import { transitionAt } from '@/scan/utils/transition.utils'
import { LOCK_DWELL, WARMUP } from '@/scan/constants/lockOn.constants'
import { advance, advanceCapture, formatLockReport, lockReport } from './engine'
import type { Quad } from '@/utils/geometry.utils'
import { project } from '@/utils/homography.utils'
import { GRID, VIEW } from '@/scan/effects/effect.testkit'
import { plainLattice, SUDOKU_LATTICE } from '@/scan/effects/common/lattice'

describe('advance', () => {
  it('makes and steps the field on the first frame', () => {
    const engine = advance(null, VIEW, GRID, 1, false)
    expect(engine.field.dots.filter((dot) => dot.target >= 0)).toHaveLength(100)
    expect(engine.scene.t).toBe(1)
  })

  it('keeps the field from frame to frame', () => {
    const first = advance(null, VIEW, null, 1, false)
    const second = advance(first, VIEW, null, 1 + 1 / 60, false)
    expect(second.field).toBe(first.field)
    expect(second.scene).toBe(first.scene)
  })

  it('makes a new field and a new scene when the view size changes', () => {
    const first = advance(null, VIEW, null, 1, false)
    const second = advance(first, { width: 804, height: 874 }, null, 1.1, false)
    expect(second.field).not.toBe(first.field)
    expect(second.scene).not.toBe(first.scene)
    expect(second.scene.width).toBe(804)
  })

  it('passes Reduce Motion to the scene', () => {
    expect(advance(null, VIEW, null, 1, true).scene.reduceMotion).toBe(true)
  })

  it('starts without capture channels', () => {
    expect(advance(null, VIEW, GRID, 1, false).scene.capture).toBeNull()
  })
})

/** Runs a still grid until the scene locks on. A new quad object per frame, as the camera gives one per detection. */
function lockedEngine() {
  let engine = advance(null, VIEW, GRID, 0, false)
  for (let t = 1 / 60; t <= 2.5; t += 1 / 60)
    engine = advance(engine, VIEW, GRID.map((p) => ({ ...p })) as Quad, t, false)
  expect(engine.scene.lockedAt).toBeGreaterThan(0)
  return engine
}

/** Frames at 60 fps with a new quad object per frame, as the camera gives one per detection. */
function stillGrid(start: ReturnType<typeof advance> | null, t0: number, t1: number) {
  let engine = start
  for (let t = t0; t <= t1 + 1e-9; t += 1 / 60)
    engine = advance(engine, VIEW, GRID.map((p) => ({ ...p })) as Quad, t, false)
  return engine!
}

describe('lock-on in the engine', () => {
  it('gives the scene the progress and the lock time of the tracker', () => {
    const halfway = stillGrid(null, 0, WARMUP + LOCK_DWELL / 2)
    expect(halfway.scene.lockProgress).toBe(halfway.lockOn.progress)
    expect(halfway.scene.lockProgress).toBeGreaterThan(0)
    expect(halfway.scene.lockProgress).toBeLessThan(1)
    expect(halfway.scene.lockedAt).toBe(-1)
    const locked = stillGrid(halfway, WARMUP + LOCK_DWELL / 2 + 1 / 60, WARMUP + LOCK_DWELL + 0.2)
    expect(locked.scene.lockProgress).toBe(1)
    expect(locked.scene.lockedAt).toBe(locked.lockOn.lockedAt)
  })

  it('fires in the frame of lock-on only', () => {
    let engine = advance(null, VIEW, GRID, 0, false)
    const fired: number[] = []
    for (let t = 1 / 60; t <= WARMUP + LOCK_DWELL + 1; t += 1 / 60) {
      engine = advance(engine, VIEW, GRID.map((p) => ({ ...p })) as Quad, t, false)
      if (engine.lockOn.fired) fired.push(t)
    }
    expect(fired).toEqual([engine.lockOn.lockedAt])
  })

  it('holds the locked quad after lock-on', () => {
    const locked = stillGrid(null, 0, WARMUP + LOCK_DWELL + 0.2)
    const quad = locked.scene.quad
    const later = advance(locked, VIEW, null, locked.scene.t + 1 / 60, false)
    expect(later.scene.quad).toBe(quad)
    expect(later.scene.lockedAt).toBe(locked.scene.lockedAt)
  })

  it('starts a new tracker when the view size changes', () => {
    const first = stillGrid(null, 0, WARMUP + LOCK_DWELL + 0.2)
    expect(first.lockOn.lockedAt).toBeGreaterThan(0)
    const second = advance(first, { width: 804, height: 874 }, GRID, first.scene.t + 1 / 60, false)
    expect(second.lockOn).not.toBe(first.lockOn)
    expect(second.scene.lockedAt).toBe(-1)
  })
})

function engineAfter(quad: Quad | null, t1: number) {
  let engine = advance(null, VIEW, quad, 0, false)
  for (let t = 1 / 60; t <= t1 + 1e-9; t += 1 / 60)
    engine = advance(engine, VIEW, quad == null ? null : (quad.map((p) => ({ ...p })) as Quad), t, false)
  return engine
}

describe('lockReport', () => {
  it('reports no grid when none is in view', () => {
    const report = lockReport(engineAfter(null, 2))
    expect(report.grid).toBe(false)
    expect(report.width).toBe(0)
    expect(report.steady).toBe(false)
    expect(report.progress).toBe(0)
  })

  it('reports the scene facts with the tracker rules for a steady big grid after the warm-up', () => {
    const report = lockReport(engineAfter(GRID, WARMUP + LOCK_DWELL / 2))
    expect(report).toMatchObject({ grid: true, steady: true, big: true, warm: true, locked: false })
    expect(report.motion).toBeLessThan(0.5)
    expect(report.progress).toBeGreaterThan(0)
  })

  it('reports locked after the dwell', () => {
    const report = lockReport(engineAfter(GRID, WARMUP + LOCK_DWELL + 0.1))
    expect(report.locked).toBe(true)
    expect(report.progress).toBe(1)
  })

  it('formats one line with every rule', () => {
    const line = formatLockReport({
      grid: true,
      steady: false,
      motion: 0.618,
      speed: 18.56,
      drift: 12.34,
      moving: false,
      width: 0.7462,
      big: true,
      warm: true,
      progress: 0,
      locked: false,
    })
    expect(line).toBe(
      'grid yes, steady no (motion 0.62, speed 18.6 pt/s), drift 12.3 pt/s moving no, width 0.75 big yes, warm yes, progress 0.00, locked no',
    )
  })
})

describe('advanceCapture', () => {
  const flat: Quad = [
    { x: 16, y: 120 },
    { x: 386, y: 120 },
    { x: 386, y: 490 },
    { x: 16, y: 490 },
  ]

  it('ignores the lock-on latch and uses the given quad', () => {
    const engine = lockedEngine()
    const channels = transitionAt(0.3, false)
    const previous = engine.scene.t
    const next = advanceCapture(engine, flat, 2.55, channels, false)
    expect(next.scene.quad).toBe(flat)
    expect(project(next.scene.m!, 1, 1).x).toBeCloseTo(386, 6)
    expect(project(next.scene.inverse!, 386, 490).y).toBeCloseTo(1, 6)
    expect(next.scene.capture).toBe(channels)
    expect(next.scene.event).toBe('none')
    expect(next.scene.t).toBe(2.55)
    expect(next.scene.dt).toBeCloseTo(2.55 - previous, 9)
  })

  it('clears the fired flag and keeps the tracker', () => {
    const engine = lockedEngine()
    engine.lockOn.fired = true
    const next = advanceCapture(engine, flat, 2.55, transitionAt(0.3, false), false)
    expect(next.lockOn).toBe(engine.lockOn)
    expect(next.lockOn.fired).toBe(false)
    expect(next.lockOn.lockedAt).toBe(next.scene.lockedAt)
  })

  it('keeps the field', () => {
    const engine = lockedEngine()
    const before = engine.field
    expect(advanceCapture(engine, flat, 2.6, transitionAt(0.3, false), false).field).toBe(before)
  })

  it('draws as under Reduce Motion in the cross-fade', () => {
    const warp = advanceCapture(lockedEngine(), flat, 2.6, transitionAt(0.3, false), false)
    expect(warp.scene.reduceMotion).toBe(false)
    const crossFade = advanceCapture(lockedEngine(), flat, 2.6, transitionAt(0.1, true), true)
    expect(crossFade.scene.reduceMotion).toBe(true)
  })

  it('leaves the capture phase on the next live frame', () => {
    const captured = advanceCapture(lockedEngine(), flat, 2.6, transitionAt(0.3, false), false)
    expect(advance(captured, VIEW, GRID, 2.7, false).scene.capture).toBeNull()
  })
})

describe('the lattice input', () => {
  it('gives the scene the sudoku lattice by default', () => {
    const engine = advance(null, VIEW, GRID, 1, false)
    expect(engine.scene.lattice).toEqual(SUDOKU_LATTICE)
  })

  it('gives the scene the lattice of the scan, also after a switch of the lattice', () => {
    const first = advance(null, VIEW, GRID, 1, false, plainLattice(4, 6))
    expect(first.scene.lattice).toEqual({ rows: 4, cols: 6, box: 0 })
    const second = advance(first, VIEW, GRID, 1 + 1 / 60, false, plainLattice(5, 5))
    expect(second.scene.lattice).toEqual({ rows: 5, cols: 5, box: 0 })
  })

  it('keeps the lattice in the capture phase', () => {
    const live = advance(null, VIEW, GRID, 1, false, plainLattice(4, 6))
    const capture = advanceCapture(live, GRID, 2, transitionAt(0.4, false), false)
    expect(capture.scene.lattice).toEqual({ rows: 4, cols: 6, box: 0 })
  })
})
