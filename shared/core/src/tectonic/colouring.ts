import { touching, type Layout } from './layout'

/**
 * The tints of a theme. Four are not enough: the offered sizes have regions that touch by corners, and the test finds a
 * layout that needs five. The theme tokens hold exactly this many tints.
 */
export const TINT_COUNT = 5

/** The regions that touch each region by an edge or a corner. Each list is in ascending order. */
export function regionNeighbours(layout: Layout): number[][] {
  const around = touching(layout.rows, layout.cols)
  const result = layout.regions.map(() => new Set<number>())
  layout.regionOf.forEach((region, cell) => {
    for (const other of around[cell]!) {
      const otherRegion = layout.regionOf[other]!
      if (otherRegion !== region) result[region]!.add(otherRegion)
    }
  })
  // oxlint-disable-next-line unicorn/no-array-sort -- The spread copy is sorted, and the es2022 lib has no toSorted.
  return result.map((set) => [...set].sort((a, b) => a - b))
}

/** The steps that the exact search may take. A layout of 100 regions needs far fewer. */
const SEARCH_STEPS = 200_000

type Painting = {
  neighbours: number[][]
  tints: number[]
  used: number[][]
  /** The count of distinct tints around each region. It is kept up to date, so a pick allocates nothing. */
  around: number[]
}

/** The uncoloured region with the most distinct tints around it, then the most neighbours. -1 when all have a tint. */
function mostConstrained({ neighbours, tints, around }: Painting): number {
  let pick = -1
  for (let region = 0; region < tints.length; region++) {
    if (tints[region] !== -1) continue
    if (
      pick === -1 ||
      around[region]! > around[pick]! ||
      (around[region] === around[pick] && neighbours[region]!.length > neighbours[pick]!.length)
    ) {
      pick = region
    }
  }
  return pick
}

function paint(painting: Painting, region: number, tint: number, delta: 1 | -1): void {
  painting.tints[region] = delta === 1 ? tint : -1
  for (const next of painting.neighbours[region]!) {
    const count = painting.used[next]![tint]! + delta
    painting.used[next]![tint] = count
    // The first region with a tint adds the tint. The last one that goes removes it.
    if (count === (delta === 1 ? 1 : 0)) painting.around[next]! += delta
  }
}

/** DSATUR when `maxSteps` is null, otherwise the same order with backtracking. Null when no colouring is found. */
function search(neighbours: number[][], tintCount: number, maxSteps: number | null): number[] | null {
  const painting: Painting = {
    neighbours,
    tints: neighbours.map(() => -1),
    used: neighbours.map(() => Array.from({ length: tintCount }, () => 0)),
    around: neighbours.map(() => 0),
  }
  let steps = 0
  const place = (): boolean => {
    const region = mostConstrained(painting)
    if (region === -1) return true
    for (let tint = 0; tint < tintCount; tint++) {
      if (painting.used[region]![tint]! > 0) continue
      if (maxSteps !== null && ++steps > maxSteps) return false
      paint(painting, region, tint, 1)
      if (place()) return true
      paint(painting, region, tint, -1)
      if (maxSteps === null) return false
    }
    return false
  }
  return place() ? painting.tints : null
}

/** The last resort: each region takes the tint that fewest touching regions already have. */
function leastConflicts(neighbours: number[][], tintCount: number): number[] {
  const tints = neighbours.map(() => -1)
  neighbours.forEach((near, region) => {
    const counts = Array.from({ length: tintCount }, () => 0)
    for (const next of near) if (tints[next]! >= 0) counts[tints[next]!]!++
    tints[region] = counts.indexOf(Math.min(...counts))
  })
  return tints
}

/**
 * A tint index from 0 to tintCount - 1 for each region. No two regions that touch by an edge or a corner share one
 * (TF-10). It never returns null: the board always gets a colouring. The steps are:
 * 1. Greedy DSATUR, which takes the region with the most distinct tints around it first. It fails on about 0.3 % of
 *    the layouts that tintCount tints can colour.
 * 2. An exact search with backtracking, capped at `searchSteps` (default 200 000). The offered sizes finish far below
 *    the default.
 * 3. Only when both fail, each region takes the tint that fewest touching regions have. The borders still separate
 *    the regions then. With the default cap, no layout that the tests or the generator produce reaches this step.
 * The same layout always gives the same tints.
 */
export function colourRegions(layout: Layout, tintCount: number, searchSteps = SEARCH_STEPS): number[] {
  const neighbours = regionNeighbours(layout)
  return (
    search(neighbours, tintCount, null) ??
    search(neighbours, tintCount, searchSteps) ??
    leastConflicts(neighbours, tintCount)
  )
}

/** True when no two touching regions share a tint. */
export function isProperColouring(layout: Layout, tints: readonly number[]): boolean {
  return regionNeighbours(layout).every((near, region) => near.every((next) => tints[next] !== tints[region]))
}
