import type { Channels } from '@/scan/utils/transition.utils'
import { assignNearest } from '@/scan/effects/common/assign'
import { crossingAt, intersections, isBoxCorner, pushOutside } from '@/scan/effects/common/geometry'
import { type EffectLattice } from '@/scan/effects/common/lattice'
import { createDots, type Dot, dotAt, twinkle, wander } from '@/scan/effects/common/layout'
import { spreadStep } from '@/scan/effects/common/spread'
import { diagonal, type Scene } from '@/scan/effects/scene'
import type { Point, Quad, ViewSize } from '@/utils/geometry.utils'
import { type Homography, project } from '@/utils/homography.utils'
import {
  FREE_ALPHA,
  GATHER_ALPHA_START,
  GATHER_ALPHA_END,
  FLIGHT,
  MAX_DELAY,
  GROW,
  GROW_BOX,
  WOBBLE,
  LOCK_BRIGHTEN,
  MARGIN,
  SPREAD_TIME,
  RELEASE_TIME,
  REDUCED_FADE,
  SPREAD_RADIUS,
  SPREAD_PUSH,
  NEAR,
  PULSE_GROW,
  INK_RADIUS,
  FREE_DRIFT,
  SPARE_OUTSIDE,
} from './gathering-dots.constants'

/** Motion above which the homes keep spreading after the first SPREAD_TIME. */
const SPREAD_MOTION = 0.5
/** The share of the dot-to-target vector by which a flight bends sideways. */
const ARC = 0.18

/** origX, origY: the home from the layout. since: start of the flight or the release. x, y, radius, alpha: what drawField draws.
 * spare: a dot that the layout does not have, for a lattice with more crossings than the layout has dots. It comes from outside the view.
 * A releasing spare leaves, and then stepField removes it. The layout dots come first in the list.
 */
export type FieldDot = Dot & {
  origX: number
  origY: number
  target: number
  delay: number
  since: number
  releasing: boolean
  spare: boolean
  fromX: number
  fromY: number
  x: number
  y: number
  radius: number
  alpha: number
}

/**
 * holding: the dots are gathered on a grid. gatheredAt: the time of the last gather, which starts the spread of the free dots.
 * capturing: the capture phase has started. Its first frame stores the position of each dot in fromX and fromY.
 */
export type FieldState = {
  dots: FieldDot[]
  holding: boolean
  gatheredAt: number
  capturing: boolean
  lattice: EffectLattice | null
}

function sameLattice(a: EffectLattice, b: EffectLattice): boolean {
  'worklet'
  return a.rows === b.rows && a.cols === b.cols && a.box === b.box
}

function smooth(x: number): number {
  'worklet'
  const c = Math.min(1, Math.max(0, x))
  return c * c * (3 - 2 * c)
}

function fieldDot(dot: Dot, spare: boolean): FieldDot {
  'worklet'
  return {
    ...dot,
    origX: dot.homeX,
    origY: dot.homeY,
    target: -1,
    delay: 0,
    since: -1,
    releasing: false,
    spare,
    fromX: dot.homeX,
    fromY: dot.homeY,
    x: dot.homeX,
    y: dot.homeY,
    radius: dot.size,
    alpha: FREE_ALPHA,
  }
}

export function createField(view: ViewSize): FieldState {
  'worklet'
  const dots: FieldDot[] = createDots(view).map((dot) => {
    'worklet'
    return fieldDot(dot, false)
  })
  return { dots, holding: false, gatheredAt: -1, capturing: false, lattice: null }
}

/** The point just past the view edge that is nearest to p. */
function outside(p: Point, view: ViewSize): Point {
  'worklet'
  const nearest = Math.min(p.x, view.width - p.x, p.y, view.height - p.y)
  if (nearest === p.x) return { x: -SPARE_OUTSIDE, y: p.y }
  if (nearest === view.width - p.x) return { x: view.width + SPARE_OUTSIDE, y: p.y }
  if (nearest === p.y) return { x: p.x, y: -SPARE_OUTSIDE }
  return { x: p.x, y: view.height + SPARE_OUTSIDE }
}

/** Sends a spare dot out of the view from where it is drawn. A spare that leaves already keeps its flight. */
function leave(d: FieldDot, t: number, view: ViewSize) {
  'worklet'
  if (d.releasing) return
  const exit = outside(d, view)
  d.homeX = exit.x
  d.homeY = exit.y
  d.fromX = d.x
  d.fromY = d.y
  d.since = t
  d.releasing = true
  d.target = -1
}

/** The dot of each target. The layout dots go first. Spare dots, old ones before new ones, cover only the targets that are left. */
function assignDots(state: FieldState, targets: Point[], view: ViewSize): number[] {
  'worklet'
  const layout: Point[] = []
  const spares: Point[] = []
  for (const d of state.dots) (d.spare ? spares : layout).push({ x: d.x, y: d.y })
  const owner = assignNearest(layout, targets)
  const uncovered: number[] = []
  const open: Point[] = []
  for (let j = 0; j < targets.length; j++) {
    const target = targets[j]
    if (target === undefined || (owner[j] ?? -1) >= 0) continue
    uncovered.push(j)
    open.push(target)
  }
  if (open.length === 0) return owner
  const reused = assignNearest(spares, open)
  for (let k = 0; k < open.length; k++) {
    const j = uncovered[k]
    const target = open[k]
    if (j === undefined || target === undefined) continue
    const spare = reused[k] ?? -1
    if (spare >= 0) {
      owner[j] = layout.length + spare
      continue
    }
    const start = outside(target, view)
    owner[j] = state.dots.length
    state.dots.push(fieldDot(dotAt(state.dots.length, start.x, start.y), true))
  }
  return owner
}

function gather(state: FieldState, m: Homography, t: number, lattice: EffectLattice, view: ViewSize) {
  'worklet'
  const targets = intersections(m, lattice)
  const owner = assignDots(state, targets, view)
  const positions: Point[] = []
  for (const d of state.dots) positions.push({ x: d.x, y: d.y })
  const needed: boolean[] = []
  for (const dot of owner) needed[dot] = true
  // Each flight starts where the dot is drawn, so a re-gather does not jump.
  for (let i = 0; i < state.dots.length; i++) {
    const d = state.dots[i]
    if (d === undefined) continue
    if (d.spare && !needed[i]) {
      leave(d, t, view)
      continue
    }
    d.target = -1
    d.releasing = false
    d.fromX = d.x
    d.fromY = d.y
    d.since = t
  }
  let longest = 0
  for (let j = 0; j < owner.length; j++) {
    const dot = owner[j]
    if (dot === undefined) continue
    const p = positions[dot]
    const target = targets[j]
    if (p === undefined || target === undefined) continue
    longest = Math.max(longest, Math.hypot(p.x - target.x, p.y - target.y))
  }
  for (let j = 0; j < owner.length; j++) {
    const dot = owner[j]
    if (dot === undefined) continue
    const d = state.dots[dot]
    const p = positions[dot]
    const target = targets[j]
    if (d === undefined || p === undefined || target === undefined) continue
    d.target = j
    d.delay = longest > 0 ? (Math.hypot(p.x - target.x, p.y - target.y) / longest) * MAX_DELAY : 0
  }
  state.holding = true
  state.lattice = lattice
  state.gatheredAt = t
}

function release(state: FieldState, t: number, view: ViewSize) {
  'worklet'
  for (const d of state.dots) {
    if (d.spare) {
      leave(d, t, view)
      continue
    }
    d.fromX = d.x
    d.fromY = d.y
    d.since = t
    d.releasing = true
    d.target = -1
    d.homeX = d.origX
    d.homeY = d.origY
  }
  state.holding = false
}

/** Indices of the free dots that can change a movable home: the movable ones, and the ones that are less than SPREAD_RADIUS outside the reach. In dot order, so the sums in spreadStep stay the same as over all free dots. */
export function selectSpreadDots(state: FieldState, centre: Point, reach: number): number[] {
  'worklet'
  const chosen: number[] = []
  const limit = reach + SPREAD_RADIUS
  for (let i = 0; i < state.dots.length; i++) {
    const d = state.dots[i]
    if (d === undefined) continue
    if (d.target >= 0 || d.spare) continue
    if (Math.hypot(d.homeX - centre.x, d.homeY - centre.y) < limit) chosen.push(i)
  }
  return chosen
}

export function spreadHomes(state: FieldState, scene: Scene, quad: Quad, m: Homography, inverse: Homography) {
  'worklet'
  const centre = project(m, 0.5, 0.5)
  const reach = diagonal(quad) * NEAR
  const chosen = selectSpreadDots(state, centre, reach)
  const dots: FieldDot[] = []
  const homes: Point[] = []
  const movable: boolean[] = []
  for (const index of chosen) {
    const d = state.dots[index]
    if (d === undefined) continue
    dots.push(d)
    homes.push({ x: d.homeX, y: d.homeY })
    movable.push(Math.hypot(d.homeX - centre.x, d.homeY - centre.y) < reach)
  }
  const next = spreadStep(homes, movable, SPREAD_RADIUS, SPREAD_PUSH)
  for (let k = 0; k < dots.length; k++) {
    const d = dots[k]
    if (d === undefined) continue
    const from = homes[k]
    const to = next[k]
    if (!movable[k] || from === undefined || to === undefined) continue
    // A clamp to the view would pull a home that the grid pushed out of the view back into the grid, and it would jump to another side.
    const leaves = to.x < 0 || to.x > scene.width || to.y < 0 || to.y > scene.height
    const home = pushOutside(leaves ? from : to, m, inverse, MARGIN)
    d.homeX = home.x
    d.homeY = home.y
  }
}

function placeGathered(
  d: FieldDot,
  t: number,
  m: Homography,
  lattice: EffectLattice,
  motion: number,
  lock: number,
  reduceMotion: boolean,
) {
  'worklet'
  const cross = crossingAt(d.target, lattice)
  const at = project(m, cross.x, cross.y)
  const grow = isBoxCorner(d.target, lattice) ? GROW_BOX : GROW
  if (reduceMotion) {
    d.x = at.x
    d.y = at.y
    d.radius = d.size * grow
    d.alpha = GATHER_ALPHA_END * (1 + LOCK_BRIGHTEN * lock) * Math.min(1, Math.max(0, (t - d.since) / REDUCED_FADE))
    return
  }
  const w = wander(d, t)
  const w0 = wander(d, d.since)
  const u = smooth((t - d.since - d.delay) / FLIGHT)
  const sx = d.fromX + w.x - w0.x
  const sy = d.fromY + w.y - w0.y
  const settle = WOBBLE * motion * (1 - lock)
  const ex = at.x + w.x * settle
  const ey = at.y + w.y * settle
  const arc = Math.sin(u * Math.PI) * ARC * (d.px / (2 * Math.PI) - 0.5)
  d.x = sx + (ex - sx) * u - (ey - sy) * arc
  d.y = sy + (ey - sy) * u + (ex - sx) * arc
  d.radius = d.size * (1 + (grow - 1) * u)
  const flicker = u >= 1 ? 1 : twinkle(d, t) + (1 - twinkle(d, t)) * lock
  d.alpha = (GATHER_ALPHA_START + (GATHER_ALPHA_END - GATHER_ALPHA_START) * u) * flicker * (1 + LOCK_BRIGHTEN * lock)
}

function placeFree(
  state: FieldState,
  d: FieldDot,
  t: number,
  m: Homography | null,
  inverse: Homography | null,
  reduceMotion: boolean,
) {
  'worklet'
  const w = reduceMotion ? { x: 0, y: 0 } : wander(d, t)
  if (m != null && inverse != null) {
    // The home keeps the side it was pushed to. Without this write-back, the nearest side flips when the grid sweeps over the home.
    const home = pushOutside({ x: d.homeX, y: d.homeY }, m, inverse, MARGIN)
    d.homeX = home.x
    d.homeY = home.y
  }
  let x = d.homeX + w.x
  let y = d.homeY + w.y
  if (m != null && inverse != null) {
    const out = pushOutside({ x, y }, m, inverse, MARGIN)
    x = out.x
    y = out.y
  }
  // A release or a spread starts where the dot is drawn, and keeps its wander.
  const start = d.releasing ? d.since : state.gatheredAt
  const span = d.releasing ? RELEASE_TIME : SPREAD_TIME
  const moving = d.releasing || (m != null && inverse != null)
  const u = reduceMotion || !moving ? 1 : smooth((t - start) / span)
  if (u < 1) {
    const w0 = wander(d, start)
    const sx = d.fromX + w.x - w0.x
    const sy = d.fromY + w.y - w0.y
    x = sx + (x - sx) * u
    y = sy + (y - sy) * u
  }
  if (d.releasing && u >= 1) d.releasing = false
  d.x = x
  d.y = y
  d.radius = d.size
  d.alpha = FREE_ALPHA * (reduceMotion ? 1 : twinkle(d, t))
}

function leaveTime(reduceMotion: boolean): number {
  'worklet'
  return reduceMotion ? REDUCED_FADE : RELEASE_TIME
}

/** Under Reduce Motion the dot fades where it is. */
function placeLeaving(d: FieldDot, t: number, reduceMotion: boolean) {
  'worklet'
  const u = smooth((t - d.since) / leaveTime(reduceMotion))
  const move = reduceMotion ? 0 : u
  d.x = d.fromX + (d.homeX - d.fromX) * move
  d.y = d.fromY + (d.homeY - d.fromY) * move
  d.radius = d.size
  d.alpha = FREE_ALPHA * (reduceMotion ? 1 - u : twinkle(d, t))
}

/**
 * The capture phase: the gathered dots ride the quad into the crossings of the correction screen, and the free dots leave.
 * A dot still in flight lands at once, because the flatten moves the grid faster than a flight.
 */
function stepCapture(state: FieldState, scene: Scene, capture: Channels): FieldState {
  'worklet'
  const m = scene.m
  if (!state.capturing) {
    for (const d of state.dots) {
      d.fromX = d.x
      d.fromY = d.y
    }
    state.capturing = true
  }
  const centre = m == null ? null : project(m, 0.5, 0.5)
  const scale = (1 + PULSE_GROW * capture.pulse) * (1 - capture.shrink) * (1 + (INK_RADIUS - 1) * capture.ink)
  for (const d of state.dots) {
    if (d.target >= 0 && m != null) {
      const cross = crossingAt(d.target, scene.lattice)
      const at = project(m, cross.x, cross.y)
      d.x = at.x
      d.y = at.y
      d.radius = d.size * (isBoxCorner(d.target, scene.lattice) ? GROW_BOX : GROW) * scale
      d.alpha = 1 - capture.shrink
      continue
    }
    let x = d.fromX
    let y = d.fromY
    // Under Reduce Motion the free dots fade in place.
    if (centre != null && !scene.reduceMotion) {
      const dx = x - centre.x
      const dy = y - centre.y
      const length = Math.hypot(dx, dy) || 1
      x += (dx / length) * FREE_DRIFT * capture.freeDrift
      y += (dy / length) * FREE_DRIFT * capture.freeDrift
    }
    d.x = x
    d.y = y
    d.radius = d.size
    d.alpha = FREE_ALPHA * (scene.reduceMotion ? 1 : twinkle(d, scene.t)) * (1 - capture.freeDrift)
  }
  return state
}

/**
 * Advances the dots to scene.t. Run stepScene or advanceCapture first. Mutates and returns state.
 * The dots gather on 'found', and also on the first frame with a grid when the field is new, so a switch to this effect while a grid is in view gathers at once.
 */
export function stepField(state: FieldState, scene: Scene): FieldState {
  'worklet'
  if (scene.capture != null) return stepCapture(state, scene, scene.capture)
  state.capturing = false
  const t = scene.t
  const quad = scene.quad
  const m = scene.m
  const inverse = scene.inverse
  const usable = quad != null && m != null && inverse != null
  if (usable) {
    const moved = state.lattice != null && !sameLattice(state.lattice, scene.lattice)
    if (scene.event === 'found' || !state.holding || moved) gather(state, m, t, scene.lattice, scene)
  } else if (state.holding) {
    release(state, t, scene)
  }
  // While the grid moves, homes that it sweeps along keep spreading, so they do not pile on the margin.
  const spreading = t - state.gatheredAt < SPREAD_TIME || scene.motion > SPREAD_MOTION
  if (usable && !scene.reduceMotion && spreading) spreadHomes(state, scene, quad, m, inverse)
  for (const d of state.dots) {
    if (d.target >= 0 && m != null)
      placeGathered(d, t, m, scene.lattice, scene.motion, scene.lockProgress, scene.reduceMotion)
    else if (d.spare) placeLeaving(d, t, scene.reduceMotion)
    else placeFree(state, d, t, m, inverse, scene.reduceMotion)
  }
  state.dots = state.dots.filter((d) => {
    'worklet'
    return !(d.spare && d.releasing && t - d.since >= leaveTime(scene.reduceMotion))
  })
  return state
}
