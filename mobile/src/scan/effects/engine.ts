import { createLockOn, type LockOn, type LockStatus, lockStatus, stepLockOn } from '@/scan/utils/lockOn.utils'
import type { Channels } from '@/scan/utils/transition.utils'
import { createField, type FieldState, stepField } from './gathering-dots'
import { createScene, type Scene, stepScene } from './scene'
import type { Quad, ViewSize } from '@/utils/geometry.utils'
import { invert, unitToQuad } from '@/utils/homography.utils'
import { MAX_STEP } from './scene.constants'
import { type EffectLattice, SUDOKU_LATTICE } from './common/lattice'

/** lockOn: the lock-on tracker. The dot field does not see it: it reads the lock-on progress from the scene. */
export type Engine = { scene: Scene; field: FieldState; lockOn: LockOn }

/** Gives the grid of the frame that stepScene made to the tracker, and the progress and the lock time back to the scene. */
export function trackLock(lockOn: LockOn, scene: Scene, zoomed = false): void {
  'worklet'
  stepLockOn(lockOn, { grid: scene.quad, found: scene.event === 'found', t: scene.t, viewWidth: scene.width, zoomed })
  scene.lockProgress = lockOn.progress
  scene.lockedAt = lockOn.lockedAt
}

/**
 * One frame on the UI thread: the scene, then the lock-on tracker, then the dot field.
 * A new view size gives a new scene, a new tracker and a new field.
 * lattice: the lines the dots gather on; a new one reaches the scene on the next frame.
 */
export function advance(
  engine: Engine | null,
  view: ViewSize,
  quad: Quad | null,
  t: number,
  reduceMotion: boolean,
  lattice: EffectLattice = SUDOKU_LATTICE,
  zoomed = false,
): Engine {
  'worklet'
  if (engine == null || engine.scene.width !== view.width || engine.scene.height !== view.height) {
    const scene = stepScene(createScene(view, lattice), quad, t, reduceMotion)
    const lockOn = createLockOn()
    trackLock(lockOn, scene)
    return { scene, field: stepField(createField(scene), scene), lockOn }
  }
  engine.scene.lattice = lattice
  const scene = stepScene(engine.scene, quad, t, reduceMotion)
  trackLock(engine.lockOn, scene, zoomed)
  return { scene, field: stepField(engine.field, scene), lockOn: engine.lockOn }
}

/**
 * One frame of the capture phase. quad: the grid in view points as the transition moves it; it replaces the locked quad.
 * The tracker stays as it was at lock-on, and its fired flag clears. The latch and the motion of the scene stay as they were
 * at lock-on. crossFade: the transition fades the layers with the Reduce Motion channels. Mutates the scene.
 */
export function advanceCapture(engine: Engine, quad: Quad, t: number, channels: Channels, crossFade: boolean): Engine {
  'worklet'
  const scene = engine.scene
  // The cross-fade replaces the motion, so the dots draw as under Reduce Motion (scan-pipeline concept).
  if (crossFade) scene.reduceMotion = true
  scene.dt = scene.t < 0 ? 0 : Math.min(MAX_STEP, Math.max(0, t - scene.t))
  scene.t = t
  const m = unitToQuad(quad)
  const inverse = m == null ? null : invert(m)
  // A degenerate quad keeps the last usable one, so the dots do not fall back to the live phase.
  if (m != null && inverse != null) {
    scene.quad = quad
    scene.m = m
    scene.inverse = inverse
  }
  scene.capture = channels
  scene.event = 'none'
  engine.lockOn.fired = false
  return { scene, field: stepField(engine.field, scene), lockOn: engine.lockOn }
}

/** The lock-on rules of this frame: the tracker status and the facts that the scene owns. motion: 0..1. speed: points per second. */
export type LockReport = LockStatus & { grid: boolean; steady: boolean; motion: number; speed: number }

export function lockReport(engine: Engine): LockReport {
  'worklet'
  const { scene } = engine
  return {
    ...lockStatus(engine.lockOn, scene.t),
    grid: scene.quad != null,
    steady: scene.steady,
    motion: scene.motion,
    speed: scene.speed,
  }
}

function yesNo(value: boolean): string {
  return value ? 'yes' : 'no'
}

export function formatLockReport(report: LockReport): string {
  return (
    `grid ${yesNo(report.grid)}, ` +
    `steady ${yesNo(report.steady)} (motion ${report.motion.toFixed(2)}, speed ${report.speed.toFixed(1)} pt/s), ` +
    `drift ${report.drift.toFixed(1)} pt/s moving ${yesNo(report.moving)}, ` +
    `width ${report.width.toFixed(2)} big ${yesNo(report.big)}, warm ${yesNo(report.warm)}, ` +
    `progress ${report.progress.toFixed(2)}, locked ${yesNo(report.locked)}`
  )
}
