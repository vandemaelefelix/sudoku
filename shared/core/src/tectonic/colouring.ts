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
  return result.map((set) => [...set].sort((a, b) => a - b))
}

/**
 * A tint index for each region, so that no two regions that touch by an edge or a corner share one (TF-10). The
 * colouring is greedy and picks the region with the most distinct tints around it first (DSATUR). The same layout
 * always gives the same tints. Returns null when `tintCount` tints are not enough.
 */
export function colourRegions(layout: Layout, tintCount: number): number[] | null {
  const neighbours = regionNeighbours(layout)
  const tints = layout.regions.map(() => -1)
  const used = layout.regions.map(() => new Set<number>())
  for (let step = 0; step < tints.length; step++) {
    let pick = -1
    for (let region = 0; region < tints.length; region++) {
      if (tints[region] !== -1) continue
      if (
        pick === -1 ||
        used[region]!.size > used[pick]!.size ||
        (used[region]!.size === used[pick]!.size && neighbours[region]!.length > neighbours[pick]!.length)
      ) {
        pick = region
      }
    }
    let tint = 0
    while (used[pick]!.has(tint)) tint++
    if (tint >= tintCount) return null
    tints[pick] = tint
    for (const next of neighbours[pick]!) used[next]!.add(tint)
  }
  return tints
}
