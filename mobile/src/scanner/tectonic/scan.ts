import { errorMessage } from '@/utils/log.utils'
import type { OutputIndex, TfliteModel } from '@/scanner/classifier'
import type { Cv, Img, Point } from '@/scanner/tectonic/cv/cv'
import { orderCorners } from './grid/flatten'
import { kink } from './grid/lattice'
import { isConvex, quadArea } from '@/scanner/quad'
import { findQuads, normalizeLighting, shrunk } from './grid/outline'
import { type PaperImage, paperImage } from './grid/paper'
import { type LatticeScan, scanLattice } from './grid/pipeline'
import { DEFAULT_SETTINGS, type Settings } from './grid/settings'
import type { Candidate, Shrink, Shrunk } from './types'
import { type Board, readDigits, readWalls, type Walls, type WallsResult } from './walls/read'

/** The failure reason when no attempt finds a grid. */
export const NO_GRID = 'no puzzle grid found in the photo'

/** The confidence at which the ladder stops. */
export const GOOD = 0.8

/** (join px, ink offset) of the last-resort retries. They also turn the trim off. */
export const FAINT_RETRIES: readonly (readonly [number, number])[] = [
  [21, 5],
  [25, 6],
]

/** Gap joining in px, tried after the outline retries. */
export const JOIN_RETRIES: readonly number[] = [11, 7, 17]

/** A read with joined gaps or without the trim is a last resort: the player must check it. */
export const LAST_RESORT_CAP = 0.48

/** The lattice bends by more than this many cells between crossings: the lattice may be wrong. */
export const KINK_LIMIT = 0.3
export const KINK_CAP = 0.45

/** A lattice rated below this has no wall step in the ladder: the walls are read only for the attempt that wins. */
export const LATTICE_ONLY_BELOW = 0.45

/** The locked outline must cover at least this share of the photo, or it is a noise quad. */
export const MIN_HINT_SHARE = 0.005

/** The locked outline grows by this share before the flatten (the live outline is tight). */
export const HINT_PAD = 0.08

/** The confidence cap when the walls read but a region is too big, and when the wall step measured nothing. */
export const BIG_REGION_CAP = 0.5
export const NO_WALLS_CAP = 0.1

/** More than this share of the edges below the uncertain confidence caps the confidence. */
export const UNCERTAIN_LIMIT = 0.2
export const UNCERTAIN_CAP = 0.6

export type ScanOptions = {
  /** false: stop after the first attempt. */
  retry?: boolean
  settings?: Partial<Settings>
  /** The ladder stops when this many ms have passed. Checked before each attempt and between its lattice and its walls, so the first attempt always runs. */
  budgetMs?: number
  /** The ladder makes at most this many attempts. */
  maxAttempts?: number
  /** The clock of the budget (default Date.now). */
  now?: () => number
  /** The outline that the live camera locked on (image px). The ladder tries it first, then the outline search. */
  hint?: Point[]
}

/** The ms that one stage took, summed over the attempts: outline, lattice, walls, digits. */
export type Timing = [string, number]

/** One attempt of the ladder: what it was, and its confidence or the reason it failed. */
export type Attempt = [string, number | string]

type Scanned = {
  confidence: number
  /** The share of cells that the lattice found directly. It breaks a tie in confidence. */
  direct: number
  scan: LatticeScan
  /** Null: the lattice was weak and the wall step is still open. */
  walls: WallsResult | null
  desc: string
  warnings: string[]
  /** The outline share and the settings of the attempt: the late wall step needs both. */
  share: number
  settings: Settings
}

/** Plain data. quad: the outline that was read (photo px). corners: the outer crossings in photo px, or null when one is missing. */
export type BoardScan =
  | {
      ok: true
      board: Board
      confidence: number
      quad: Point[]
      corners: Point[] | null
      /** The straightened paper for the check crops. Absent when it could not be made. */
      paper?: PaperImage
      attempts: Attempt[]
      warnings: string[]
      timings: Timing[]
    }
  | {
      ok: false
      reason: string
      walls: Walls | null
      confidence: number
      attempts: Attempt[]
      warnings: string[]
      timings: Timing[]
    }

function meanStd(values: number[]): [number, number] {
  'worklet'
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  return [mean, Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length)]
}

function rate(
  scan: LatticeScan,
  walls: WallsResult | null,
  s: Settings,
  share: number,
): { confidence: number; warnings: string[] } {
  'worklet'
  const warnings: string[] = []
  let confidence = 1
  const fail = (limit: number, text: string) => {
    confidence = Math.min(confidence, limit)
    warnings.push(text)
  }
  const { lattice, flat } = scan
  const { rows, cols, V, stats } = lattice
  const n = rows * cols
  if (rows < 2 || cols < 2) fail(0, `grid read as ${rows}x${cols}`)
  if (share < 0.02) fail(0.2, 'the chosen grid covers less than 2 % of the image')
  if (s.joinGap > 0)
    fail(LAST_RESORT_CAP, `read with the gaps in thin lines joined (${s.joinGap} px): check the grid by eye`)
  if (!s.trim) fail(LAST_RESORT_CAP, 'read with the trim box off and a low ink threshold: check the grid by eye')
  const direct = stats.direct / Math.max(n, 1)
  if (direct < 0.3) fail(0.2, `only ${stats.direct} of ${n} cells found directly`)
  else if (direct < 0.4) fail(0.45, `only ${stats.direct} of ${n} cells found directly`)
  if (stats.failed > 0) fail(0.45, `${stats.failed} cells could not be built`)
  const stride = cols + 1
  const x = (r: number, c: number) => V[(r * stride + c) * 2]!
  const y = (r: number, c: number) => V[(r * stride + c) * 2 + 1]!
  const widths: number[] = []
  const heights: number[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      widths.push(Math.hypot(x(r, c + 1) - x(r, c), y(r, c + 1) - y(r, c)))
      heights.push(Math.hypot(x(r + 1, c) - x(r, c), y(r + 1, c) - y(r, c)))
    }
  }
  if (widths.some(Number.isNaN) || heights.some(Number.isNaN)) {
    fail(0.3, 'some lattice crossings could not be placed')
  } else if (widths.length > 0) {
    const [wm, wsd] = meanStd(widths)
    const [hm, hsd] = meanStd(heights)
    if (Math.max(wsd / wm, hsd / hm) > 0.2) fail(0.3, 'cell sizes are not uniform')
    if (!(wm / hm >= 0.7 && wm / hm <= 1.45)) fail(0.3, `cells are ${(wm / hm).toFixed(2)} times wider than tall`)
  }
  const size = Math.sqrt(stats.medianArea)
  let left = Infinity
  let right = Infinity
  let top = Infinity
  let bottom = Infinity
  for (let r = 0; r <= rows; r++) {
    left = Math.min(left, x(r, 0))
    right = Math.min(right, flat.width - x(r, cols))
  }
  for (let c = 0; c <= cols; c++) {
    top = Math.min(top, y(0, c))
    bottom = Math.min(bottom, flat.height - y(rows, c))
  }
  const gaps: [string, number][] = [
    ['left', left],
    ['right', right],
    ['top', top],
    ['bottom', bottom],
  ]
  for (const [side, gap] of gaps) {
    if (gap > 0.8 * size)
      fail(
        0.45,
        `${(gap / size).toFixed(1)} cells of empty space at the ${side} of the grid: a row or column may be missing`,
      )
    else if (gap < 0.05 * size)
      fail(0.7, `the grid reaches the ${side} edge of the image: the outer border may be cut off`)
  }
  if (stats.bigBlobs > 0.5 * n) fail(0.3, `${stats.bigBlobs} leftover areas bigger than a cell`)
  const bend = kink(V, rows, cols)
  if (bend > KINK_LIMIT)
    fail(KINK_CAP, `grid lines bend by ${bend.toFixed(2)} cells between crossings: the lattice may be wrong`)
  if (walls === null) return { confidence, warnings }
  if (walls.walls === null) {
    fail(NO_WALLS_CAP, 'the walls could not be measured')
  } else {
    if (!walls.ok) fail(BIG_REGION_CAP, walls.reason)
    if (walls.walls.uncertain.length > UNCERTAIN_LIMIT * walls.walls.edges.length)
      fail(UNCERTAIN_CAP, `${walls.walls.uncertain.length} of ${walls.walls.edges.length} edges are uncertain`)
  }
  return { confidence, warnings }
}

/**
 * How far to trust one attempt, 0..1: the lowest cap of every check that fails. Each failed check adds a warning.
 * The checks follow the Python scanner: the lattice (found cells, cell sizes, gaps at the border, bend) and the walls (edges that are not sure).
 */
export function rateScan(
  scan: LatticeScan,
  walls: WallsResult,
  s: Settings,
  share: number,
): { confidence: number; warnings: string[] } {
  'worklet'
  return rate(scan, walls, s, share)
}

/** The rating of the lattice checks alone: the walls are not read yet. */
export function rateLattice(scan: LatticeScan, s: Settings, share: number): { confidence: number; warnings: string[] } {
  'worklet'
  return rate(scan, null, s, share)
}

function sameQuad(a: Point[], b: Point[], tolerance = 0.03): boolean {
  'worklet'
  const p = orderCorners(a)
  const q = orderCorners(b)
  let worst = 0
  for (let i = 0; i < 4; i++) worst = Math.max(worst, Math.hypot(p[i]!.x - q[i]!.x, p[i]!.y - q[i]!.y))
  const xs = p.map((c) => c.x)
  const ys = p.map((c) => c.y)
  return worst < tolerance * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
}

function sameSettings(a: Settings, b: Settings): boolean {
  'worklet'
  return (Object.keys(a) as (keyof Settings)[]).every((k) => a[k] === b[k])
}

function wallLattice(scan: LatticeScan) {
  'worklet'
  const { rows, cols, V, stats } = scan.lattice
  return { rows, cols, V, medianArea: stats.medianArea }
}

/** The locked outline must be a convex quad of the photo with a plausible size. A bad one goes to the outline search. */
export function plausibleHint(hint: Point[], width: number, height: number): boolean {
  'worklet'
  if (hint.length !== 4) return false
  const slack = 0.02
  const inside = hint.every(
    (p) =>
      Number.isFinite(p.x) &&
      Number.isFinite(p.y) &&
      p.x >= -slack * width &&
      p.x <= (1 + slack) * width &&
      p.y >= -slack * height &&
      p.y <= (1 + slack) * height,
  )
  if (!inside) return false
  const unit = hint.map((p) => ({ x: p.x / width, y: p.y / height })) as [Point, Point, Point, Point]
  const share = quadArea(unit)
  return isConvex(unit) && share >= MIN_HINT_SHARE && share <= 1
}

/** The part of the settings that the outline search reads. */
function detection(s: Settings): string {
  'worklet'
  return `${s.detectLongSide}|${s.blurSize}|${s.thresholdBlock}|${s.thresholdC}|${s.approxEpsilon}`
}

/** The paper image never decides the scan: a failure here only means no crops. */
function madePaper(cv: Cv, scan: LatticeScan): PaperImage | null {
  'worklet'
  try {
    return paperImage(cv, scan.flat, scan.lattice)
  } catch {
    return null
  }
}

/**
 * The whole scan of one photo, the retry ladder: lattice, walls, then digits. Never throws.
 * The ladder tries the best outline with the default settings, the other outlines, other settings on the best outline,
 * other detection sizes, gap joining and the faint retries. It stops at the first attempt with confidence of GOOD or more,
 * or when the budget is spent. The digits are read once, for the best attempt.
 * `ok: false` keeps the walls of the best attempt, so the correction step can still show them.
 */
export function scanBoard(
  cv: Cv,
  image: Img,
  model: TfliteModel,
  outputs: OutputIndex,
  options: ScanOptions = {},
): BoardScan {
  'worklet'
  const retry = options.retry ?? true
  const now = options.now ?? Date.now
  const start = options.budgetMs === undefined ? 0 : now()
  const s: Settings = { ...DEFAULT_SETTINGS, ...options.settings }
  const attempts: Attempt[] = []
  const seen: Point[][] = []
  const shrunkCopies = new Map<Img, Map<number, Shrunk>>()
  const found = new Map<Img, Map<string, Candidate[]>>()
  let normalized: Img | null = null
  let best: Scanned | null = null
  let outOfTime = false
  let capped = false
  const spent = new Map<string, number>()
  /** Runs a stage and adds its ms to the timing of its name. */
  const timed = <T>(stage: string, run: () => T): T => {
    const begin = Date.now()
    try {
      return run()
    } finally {
      spent.set(stage, (spent.get(stage) ?? 0) + Date.now() - begin)
    }
  }
  const overBudget = () => options.budgetMs !== undefined && attempts.length > 0 && now() - start >= options.budgetMs

  const shrink: Shrink = (img, longSide) => {
    let bySize = shrunkCopies.get(img)
    if (!bySize) shrunkCopies.set(img, (bySize = new Map()))
    let copy = bySize.get(longSide)
    if (!copy) bySize.set(longSide, (copy = shrunk(cv, img, longSide)))
    return copy
  }
  const view = (st: Settings): Img => {
    if (!st.normalize) return image
    return (normalized ??= normalizeLighting(cv, image, undefined, shrink))
  }
  const quads = (img: Img, st: Settings, loose = false): Candidate[] => {
    let byKey = found.get(img)
    if (!byKey) found.set(img, (byKey = new Map()))
    const key = `${detection(st)}|${loose}`
    let result = byKey.get(key)
    if (result === undefined) {
      result = timed('outline', () => findQuads(cv, img, st, loose, shrink))
      // Nothing at the default detection: fall back to the 4 sharpest corners of the outline.
      if (loose && result.length === 0 && detection(st) === detection(s) && quads(img, st).length === 0)
        result = timed('outline', () => findQuads(cv, img, st, loose, shrink, true))
      byKey.set(key, result)
    }
    return result
  }
  const better = (a: Scanned, b: Scanned | null) =>
    b === null || a.confidence > b.confidence || (a.confidence === b.confidence && a.direct > b.direct)

  /** One candidate with one setting. True when the search can stop. */
  const attempt = (desc: string, st: Settings, quad: Point[], share: number, contour: Point[] | null): boolean => {
    if (options.maxAttempts !== undefined && attempts.length >= options.maxAttempts) {
      capped = true
      return true
    }
    if (overBudget()) {
      outOfTime = true
      return true
    }
    try {
      const scan = timed('lattice', () => scanLattice(cv, view(st), quad, st, contour))
      if (overBudget()) {
        outOfTime = true
        return true
      }
      const { lattice } = scan
      const weak = rateLattice(scan, st, share)
      const walls =
        weak.confidence < LATTICE_ONLY_BELOW
          ? null
          : timed('walls', () => readWalls(cv, scan.flat, wallLattice(scan), st))
      const rated = walls === null ? weak : rateScan(scan, walls, st, share)
      attempts.push([desc, Math.round(rated.confidence * 100) / 100])
      const result: Scanned = {
        confidence: rated.confidence,
        direct: lattice.stats.direct / Math.max(lattice.rows * lattice.cols, 1),
        scan,
        walls,
        desc,
        warnings: rated.warnings,
        share,
        settings: st,
      }
      if (better(result, best)) best = result
    } catch (error) {
      // A bad candidate must not stop the others.
      attempts.push([desc, `failed: ${errorMessage(error)}`])
    }
    return !retry || (best !== null && (best as Scanned).confidence >= GOOD)
  }

  /** The top 2 strict, then the top 2 loose candidates of a detection setting; skips the ones that were tried. */
  const outlines = (detect: Settings, tag: string, again = false): boolean => {
    const mine: Point[][] = []
    for (const loose of [false, true]) {
      for (const candidate of quads(view(detect), detect, loose).slice(0, 2)) {
        if ((again ? mine : seen).some((q) => sameQuad(candidate.quad, q))) continue
        mine.push(candidate.quad)
        seen.push(candidate.quad)
        if (
          attempt(
            `${tag}${loose ? ' loose' : ''} outline ${seen.length}`,
            detect,
            candidate.quad,
            candidate.share,
            candidate.contour,
          )
        )
          return true
      }
    }
    return false
  }

  // The best of strict and loose outlines ranked together: a bent border is read whole at once.
  let done = false
  if (options.hint !== undefined && plausibleHint(options.hint, image.width, image.height)) {
    const xs = options.hint.map((p) => p.x)
    const ys = options.hint.map((p) => p.y)
    const share =
      ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))) / (image.width * image.height)
    done = attempt('locked outline', { ...s, pad: HINT_PAD }, options.hint, share, null)
  }
  const top = done ? undefined : quads(view(s), s, true)[0]
  if (top) {
    seen.push(top.quad)
    done = attempt('default outline 1', s, top.quad, top.share, top.contour)
  }
  if (!done) done = outlines(s, 'default')
  const first = best as Scanned | null
  if (!done && first !== null) {
    const variants: [string, Settings][] = [
      ['pad 0.08', { ...s, pad: 0.08 }],
      ['pad 0.12', { ...s, pad: 0.12 }],
      ['normalise', { ...s, normalize: true }],
      ['ink offset 5', { ...s, inkC: 5 }],
    ]
    for (const [tag, variant] of variants) {
      if (!sameSettings(variant, s) && attempt(tag, variant, first.scan.quad, 1, null)) {
        done = true
        break
      }
    }
  }
  const detections: [string, Settings][] = [
    ['detect 1000', { ...s, detectLongSide: 1000 }],
    ['detect 480', { ...s, detectLongSide: 480 }],
    ['block 21', { ...s, thresholdBlock: 21 }],
    ['block 41 c 5', { ...s, thresholdBlock: 41, thresholdC: 5 }],
  ]
  for (const [tag, variant] of detections) {
    if (done) break
    done = outlines(variant, tag)
  }
  for (const gap of JOIN_RETRIES) {
    if (done) break
    done = outlines({ ...s, joinGap: gap }, `join ${gap}`, true)
  }
  for (const [gap, offset] of FAINT_RETRIES) {
    if (done) break
    done = outlines({ ...s, joinGap: gap, inkC: offset, trim: false }, `faint ${gap}/${offset}`, true)
  }
  const budget = outOfTime
    ? [`stopped after ${attempts.length} attempts: the time budget of ${options.budgetMs} ms ran out`]
    : capped
      ? [`stopped after ${attempts.length} attempts: the cap of ${options.maxAttempts} attempts`]
      : []
  const timings = (): Timing[] =>
    ['outline', 'lattice', 'walls', 'digits'].map((stage) => [stage, spent.get(stage) ?? 0])
  const winner = best as Scanned | null
  if (winner === null)
    return { ok: false, reason: NO_GRID, walls: null, confidence: 0, attempts, warnings: budget, timings: timings() }
  // The wall step of a weak lattice was skipped in the ladder. Only the winner needs it.
  let measured = winner.walls
  let confidence = winner.confidence
  let warnings = [...winner.warnings, ...budget]
  if (measured === null) {
    const { scan, settings } = winner
    const late = timed('walls', () => readWalls(cv, scan.flat, wallLattice(scan), settings))
    measured = late
    const rated = rateScan(scan, late, settings, winner.share)
    confidence = rated.confidence
    warnings = [...rated.warnings, ...budget]
  }
  const walls = measured.walls
  if (walls === null || !measured.ok)
    return {
      ok: false,
      reason: measured.ok ? NO_GRID : measured.reason,
      walls,
      confidence,
      attempts,
      warnings,
      timings: timings(),
    }
  const read = timed('digits', () => readDigits(cv, winner.scan, walls, model, outputs))
  if (!read.ok)
    return { ok: false, reason: read.reason, walls: read.walls, confidence, attempts, warnings, timings: timings() }
  const paper = madePaper(cv, winner.scan)
  return {
    ok: true,
    board: read.board,
    confidence,
    quad: winner.scan.quad,
    corners: winner.scan.corners,
    ...(paper === null ? {} : { paper }),
    attempts,
    warnings,
    timings: timings(),
  }
}
