import { fallbackRank, LEVELS, type Level } from '../common/level'
import { createRandom, shuffled, type Random } from '../common/random'
import { createCarver } from './carver'
import { gradePuzzle, hardStepsPer100 } from './grade'
import { makeLayout, MAX_REGION_SIZE, touching, type Layout } from './layout'
import { defaultMaxRegionSize, smallestMaxRegionSize } from './sizes'
import { stepRange } from './stepRanges'

/**
 * The attempts for the requested level before the generator takes the nearest level. Python tried 30. The numbers of
 * the spike show that 30 hits Easy, Medium and Expert at the allowed sizes (ADR-011, amendment "generation by
 * technique").
 */
export const MAX_ATTEMPTS = 30

/** See candidateLimit. */
const CANDIDATE_CELLS = 2000
const MAX_CANDIDATES = 10

/** The layouts that one attempt may try before the generator gives up. A layout fails when the repair budget runs out. */
const LAYOUT_TRIES = 20

const MIN_REGION_SIZE = 2

/** The most patches that one Hard or Expert carve carves again before it gives up its level. */
const PATCH_LIMIT = 100

/** A patch is a square of 5 x 5 cells. The grid edge cuts it off. */
const PATCH_REACH = 2

/** The smallest maximum region size of any grid. A large grid starts higher: see smallestMaxRegionSize. */
export const MIN_MAX_REGION_SIZE = 4

/**
 * Identity of a puzzle is the seed, the size, the requested level and the maximum region size. `level` is the real
 * grade, which differs from `requested` after a miss (ADR-036).
 */
export type GeneratedPuzzle = {
  readonly seed: number
  readonly rows: number
  readonly cols: number
  readonly maxRegionSize: number
  readonly requested: Level
  readonly level: Level
  readonly layout: Layout
  readonly givens: readonly number[]
  readonly solution: readonly number[]
}

export type GenerateOptions = {
  /** The attempts for the requested level. The default is MAX_ATTEMPTS. At least 1. */
  readonly maxAttempts?: number
  /** The most cells in one region, from 4 to 9, and from 5 on a grid over 64 cells. Defaults to 5, or 6 when a side is over 12. */
  readonly maxRegionSize?: number
}

type CarveOption = {
  /**
   * The level whose techniques may remove givens. It defaults to the requested level. A test sets a higher one
   * to get a puzzle that is too hard, which the miss rule must then fix.
   */
  readonly carveLevel?: Level
}

/**
 * Random regions and a valid full solution. The greedy fill takes the free cell with the fewest usable digits and
 * grows a region there. When a cell cannot be served, the regions around it dissolve and fill again. Returns
 * null when 30 steps per cell are not enough.
 */
export function randomFilledLayout(
  rows: number,
  cols: number,
  random: Random,
  maxSize = defaultMaxRegionSize(rows, cols),
): { layout: Layout; solution: number[] } | null {
  const total = rows * cols
  const around = touching(rows, cols)
  const orth = around.map((near, cell) =>
    near.filter(
      (other) =>
        Math.abs(Math.floor(other / cols) - Math.floor(cell / cols)) + Math.abs((other % cols) - (cell % cols)) === 1,
    ),
  )
  const owner = Array.from({ length: total }, () => -1)
  const value = Array.from({ length: total }, () => 0)
  const regions = new Map<number, number[]>()
  let nextId = 0
  const free = new Set(Array.from({ length: total }, (_, cell) => cell))
  // The free cells that touch a filled cell. Only these are worth ranking.
  const edge = new Set<number>()

  const refresh = (cells: readonly number[]): void => {
    const touched = new Set<number>()
    for (const cell of cells) {
      touched.add(cell)
      for (const other of around[cell]!) touched.add(other)
    }
    for (const cell of touched) {
      if (free.has(cell) && around[cell]!.some((other) => owner[other] !== -1)) edge.add(cell)
      else edge.delete(cell)
    }
  }

  const usable = (cell: number): number[] => {
    const near = new Set(around[cell]!.map((other) => value[other]!))
    const digits: number[] = []
    for (let digit = 1; digit <= maxSize; digit++) if (!near.has(digit)) digits.push(digit)
    return digits
  }

  const freeExits = (cell: number): number => orth[cell]!.filter((other) => owner[other] === -1).length

  const grow = (start: number, size: number): number[] => {
    const cells = [start]
    owner[start] = nextId
    while (cells.length < size) {
      const frontier = [...new Set(cells.flatMap((cell) => orth[cell]!.filter((other) => owner[other] === -1)))]
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the fresh array of this call
      frontier.sort((a, b) => a - b)
      if (frontier.length === 0) break
      const exits = frontier.map(freeExits)
      // The cells that are about to lose every other way out go first.
      const fewest = Math.min(...exits)
      const pool = random() < 0.6 ? frontier.filter((_, index) => exits[index] === fewest) : frontier
      const cell = pool[Math.floor(random() * pool.length)]!
      owner[cell] = nextId
      cells.push(cell)
    }
    return cells
  }

  /** Gives the region a permutation of 1 to its size that fits the filled cells around it. */
  const assign = (cells: readonly number[]): boolean => {
    const used = new Set<number>()
    const place = (position: number): boolean => {
      if (position === cells.length) return true
      const cell = cells[position]!
      const near = new Set(around[cell]!.map((other) => value[other]!))
      const options: number[] = []
      for (let digit = 1; digit <= cells.length; digit++) if (!used.has(digit) && !near.has(digit)) options.push(digit)
      for (const digit of shuffled(options, random)) {
        value[cell] = digit
        used.add(digit)
        if (place(position + 1)) return true
        used.delete(digit)
        value[cell] = 0
      }
      return false
    }
    return place(0)
  }

  /** The new region may not cut off a free pocket of 1 to 3 cells. Those almost never get a valid fill. */
  const pocketTooSmall = (cells: readonly number[]): boolean => {
    const limit = Math.min(maxSize, 4)
    const left = free.size - cells.length
    const starts = new Set(cells.flatMap((cell) => orth[cell]!.filter((other) => owner[other] === -1)))
    for (const start of starts) {
      const seen = new Set([start])
      const todo = [start]
      while (todo.length > 0 && seen.size < limit) {
        for (const other of orth[todo.pop()!]!) {
          if (owner[other] === -1 && !seen.has(other)) {
            seen.add(other)
            todo.push(other)
          }
        }
      }
      if (seen.size < limit && seen.size !== left) return true
    }
    return false
  }

  /** No free cell next to the new region may be left without a usable digit. */
  const viable = (cells: readonly number[]): boolean => {
    if (pocketTooSmall(cells)) return false
    const near = new Set(cells.flatMap((cell) => around[cell]!))
    for (const cell of near) {
      if (owner[cell] !== -1) continue
      const options = usable(cell)
      const alone = orth[cell]!.every((other) => owner[other] !== -1)
      if (alone ? !options.includes(1) : options.length === 0) return false
    }
    return true
  }

  const tryRegion = (start: number, smallest: number): boolean => {
    const tries = 14
    for (let attempt = 0; attempt < tries; attempt++) {
      const size = random() < 0.4 ? MIN_REGION_SIZE + Math.floor(random() * (maxSize - MIN_REGION_SIZE + 1)) : maxSize
      const cells = grow(start, Math.max(size, smallest))
      if ((cells.length >= MIN_REGION_SIZE || attempt >= Math.floor(tries / 2)) && assign(cells) && viable(cells)) {
        regions.set(nextId, cells)
        nextId++
        for (const cell of cells) free.delete(cell)
        refresh(cells)
        return true
      }
      for (const cell of cells) {
        owner[cell] = -1
        value[cell] = 0
      }
    }
    return false
  }

  /** Frees the regions that touch the cell: each one with chance 0.7, and at least one. */
  const dissolveAround = (cell: number): void => {
    const near = [...new Set(around[cell]!.map((other) => owner[other]!).filter((id) => id !== -1))]
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the fresh array of this call
    near.sort((a, b) => a - b)
    if (near.length === 0) return
    const keepOne = near[Math.floor(random() * near.length)]!
    for (const id of near) {
      if (id === keepOne || random() < 0.7) {
        const cells = regions.get(id)!
        regions.delete(id)
        for (const other of cells) {
          owner[other] = -1
          value[other] = 0
          free.add(other)
        }
        refresh(cells)
      }
    }
  }

  for (let step = 0; step <= 30 * total; step++) {
    if (free.size === 0) {
      const regionOf = Array.from({ length: total }, () => -1)
      const ids = new Map<number, number>()
      for (const [id, cells] of regions) for (const cell of cells) regionOf[cell] = id
      // The ids follow the first cell of each region, so that the layout does not depend on the fill order.
      const renumbered = regionOf.map((id) => {
        if (!ids.has(id)) ids.set(id, ids.size)
        return ids.get(id)!
      })
      return { layout: makeLayout(rows, cols, renumbered), solution: value }
    }
    if (step === 30 * total) break
    let start = -1
    let best: [number, number, number] | undefined
    for (const cell of edge.size > 0 ? edge : free) {
      const key: [number, number, number] = [usable(cell).length, freeExits(cell), cell]
      if (
        best === undefined ||
        key[0] < best[0] ||
        (key[0] === best[0] && (key[1] < best[1] || (key[1] === best[1] && key[2] < best[2])))
      ) {
        best = key
        start = cell
      }
    }
    const options = usable(start)
    if (options.length === 0 || !tryRegion(start, options[0]!)) dissolveAround(start)
  }
  return null
}

/** The cell and the cells at most PATCH_REACH rows and columns away from it. */
function patchAround({ rows, cols }: Layout, centre: number): number[] {
  const row = Math.floor(centre / cols)
  const col = centre % cols
  const cells: number[] = []
  for (let r = Math.max(0, row - PATCH_REACH); r <= Math.min(rows - 1, row + PATCH_REACH); r++) {
    for (let c = Math.max(0, col - PATCH_REACH); c <= Math.min(cols - 1, col + PATCH_REACH); c++) {
      cells.push(r * cols + c)
    }
  }
  return cells
}

/**
 * Drops givens in random order. A drop stays only when the techniques up to `level` still solve the
 * puzzle. A sound solve proves that the puzzle has one solution.
 *
 * One pass seldom needs a Hard or Expert technique on a large grid. For these levels, random patches get their givens
 * back and lose them again in a new order, until a removal needs the level. Easy and Medium stop after the first
 * pass, so they take nothing more from `random`.
 */
function carveGivens(layout: Layout, solution: readonly number[], level: Level, random: Random): number[] {
  const carver = createCarver(layout, solution, level)
  /**
   * True when one of the removals needs the level. The later removals only take givens away, so the level stays
   * needed until a restore.
   */
  const removeAll = (cells: readonly number[]): boolean => {
    let needed = false
    for (const cell of shuffled(cells, random)) if (carver.remove(cell).needed === level) needed = true
    return needed
  }

  let reached = removeAll(Array.from(solution.keys()))
  if (level === 'hard' || level === 'expert') {
    for (let patches = 0; !reached && patches < PATCH_LIMIT; patches++) {
      const patch = patchAround(layout, Math.floor(random() * solution.length))
      for (const cell of patch) carver.restore(cell)
      // The pass goes on after the first hit: to lower the level there would keep most givens of the level.
      reached = removeAll(patch)
    }
  }
  return carver.givens()
}

/**
 * The most candidates of the requested level that the generator compares with the range of hard steps. A large grid
 * gets fewer, because each candidate takes longer.
 */
export function candidateLimit(cells: number): number {
  return Math.min(MAX_CANDIDATES, Math.max(1, Math.floor(CANDIDATE_CELLS / cells)))
}

/** Reveals givens of the solution, in random order, until the grade fits the level. A full grid is easy. */
function reveal(
  layout: Layout,
  givens: readonly number[],
  solution: readonly number[],
  level: Level,
  random: Random,
): number[] {
  const revealed = [...givens]
  const fits = (): boolean => LEVELS.indexOf(gradePuzzle({ layout, givens: revealed }).level) <= LEVELS.indexOf(level)
  const hidden = Array.from(revealed.keys()).filter((cell) => revealed[cell] === 0)
  for (const cell of shuffled(hidden, random)) {
    if (fits()) break
    revealed[cell] = solution[cell]!
  }
  return revealed
}

type Attempt = { layout: Layout; givens: number[]; solution: number[]; graded: Level }

/**
 * Tries `maxAttempts` layouts from one random stream. An easy request keeps the first puzzle that grades as easy.
 * Every other level keeps the first puzzle of the level whose hard steps are in the range. When none is in the range,
 * it keeps the closest one of at most candidateLimit puzzles of the level. When no puzzle has the level, it keeps the
 * attempt that `fallbackRank` ranks first. A puzzle that is too hard gets givens until its grade fits. A puzzle that is
 * too easy stays, and `level` reports its real grade. The puzzle has one solution.
 */
export function generateAtLevel(
  seed: number,
  rows: number,
  cols: number,
  requested: Level,
  {
    maxAttempts = MAX_ATTEMPTS,
    maxRegionSize = defaultMaxRegionSize(rows, cols),
    carveLevel = requested,
  }: GenerateOptions & CarveOption = {},
): GeneratedPuzzle {
  const random = createRandom(seed)
  const range = stepRange(requested, maxRegionSize)
  let found = 0
  let closest: { puzzle: GeneratedPuzzle; distance: number } | undefined
  let best: Attempt | undefined
  for (let attempt = 0; attempt < Math.max(1, maxAttempts); attempt++) {
    let built: ReturnType<typeof randomFilledLayout> = null
    for (let tries = 0; built === null && tries < LAYOUT_TRIES; tries++) {
      built = randomFilledLayout(rows, cols, random, maxRegionSize)
    }
    if (built === null) continue
    const givens = carveGivens(built.layout, built.solution, carveLevel, random)
    const graded = gradePuzzle({ layout: built.layout, givens }).level
    if (graded === requested) {
      const puzzle: GeneratedPuzzle = {
        seed,
        rows,
        cols,
        maxRegionSize,
        requested,
        level: graded,
        layout: built.layout,
        givens,
        solution: built.solution,
      }
      if (range === undefined) return puzzle
      const steps = hardStepsPer100(puzzle)
      const distance = Math.max(0, range[0] - steps, steps - range[1])
      if (distance === 0) return puzzle
      if (closest === undefined || distance < closest.distance) closest = { puzzle, distance }
      if (++found >= candidateLimit(rows * cols)) break
      continue
    }
    if (best === undefined || fallbackRank(graded, requested) < fallbackRank(best.graded, requested)) {
      best = { layout: built.layout, givens, solution: built.solution, graded }
    }
  }
  if (closest !== undefined) return closest.puzzle
  if (best === undefined) throw new RangeError(`No ${rows} x ${cols} layout was found for the seed ${seed}`)
  const givens =
    LEVELS.indexOf(best.graded) > LEVELS.indexOf(requested)
      ? reveal(best.layout, best.givens, best.solution, requested, random)
      : best.givens
  const level = gradePuzzle({ layout: best.layout, givens }).level
  return { seed, rows, cols, maxRegionSize, requested, level, layout: best.layout, givens, solution: best.solution }
}

/**
 * The puzzle for a seed, a size, a level and a maximum region size. The same input gives the same puzzle on every
 * device. It gives a puzzle with one solution, but `level` can differ from the request. Throws a RangeError for an
 * unknown level, a seed that is not an integer from 0 to 0xffffffff, a size that is not a whole number of 1 or more,
 * a maximum region size outside 4 to 9, or 4 on a grid over 64 cells. It also throws when no layout is found after 20
 * tries in every attempt.
 */
export function generate(
  seed: number,
  rows: number,
  cols: number,
  level: Level,
  options?: GenerateOptions,
): GeneratedPuzzle {
  if (!LEVELS.includes(level)) throw new RangeError(`Unknown level ${String(level)}`)
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError(`A seed is an integer from 0 to ${0xffffffff}, not ${seed}`)
  }
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) {
    throw new RangeError(`A grid of ${rows} x ${cols} cells is not possible`)
  }
  const maxRegionSize = options?.maxRegionSize
  if (
    maxRegionSize !== undefined &&
    (!Number.isInteger(maxRegionSize) || maxRegionSize < MIN_MAX_REGION_SIZE || maxRegionSize > MAX_REGION_SIZE)
  ) {
    throw new RangeError(
      `A maximum region size is an integer from ${MIN_MAX_REGION_SIZE} to ${MAX_REGION_SIZE}, not ${String(maxRegionSize)}`,
    )
  }
  if (maxRegionSize !== undefined && maxRegionSize < smallestMaxRegionSize(rows, cols)) {
    throw new RangeError(`A grid of ${rows} x ${cols} cells needs a larger maximum region size than ${maxRegionSize}`)
  }
  return generateAtLevel(seed, rows, cols, level, {
    ...(options?.maxAttempts === undefined ? {} : { maxAttempts: options.maxAttempts }),
    ...(maxRegionSize === undefined ? {} : { maxRegionSize }),
  })
}
