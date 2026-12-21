import { checkDraft, type Draft, regionOfCells } from '@/tectonic/utils/correction.utils'

/** The most edges that one suggestion flips. A scan that needs more is a bad scan: the player retakes it. */
export const MAX_FLIPS = 3

/** The most edges that the search flips from. The edges with the lowest confidence come first. */
const MAX_POOL = 18

/** The most layouts that the search checks. It keeps the search to a few milliseconds on a 10 x 10 board. */
const MAX_NODES = 4000

/** The most suggestions that the search returns. */
export const MAX_SUGGESTIONS = 6

/** The edges to flip, in the order of the draft. A wall becomes a line, and a line becomes a wall. */
export type Fix = readonly number[]

const NO_EDGES: ReadonlySet<number> = new Set()

function flipped(draft: Draft, edges: readonly number[]): Draft {
  return { ...draft, thick: draft.thick.map((thick, k) => (edges.includes(k) ? !thick : thick)) }
}

function cellOf(draft: Draft, edge: number, end: 0 | 1): number {
  const { r, c, down } = draft.edges[edge]!
  const from = r * draft.cols + c
  return end === 0 ? from : down ? from + draft.cols : from + 1
}

/** The edges that can change an issue: the edges that touch a region with a problem, without the edges that the player set or confirmed. */
function candidatePool(draft: Draft, confirmed: ReadonlySet<number>): number[] {
  const { bigRegions, looseWalls, badDigits } = checkDraft(draft)
  const regionOf = regionOfCells(draft)
  const involved = new Set<number>(bigRegions)
  for (const k of looseWalls) involved.add(regionOf[cellOf(draft, k, 0)]!)
  for (const cell of badDigits) involved.add(regionOf[cell]!)
  return draft.edges
    .map((_edge, k) => k)
    .filter((k) => !draft.handEdges.includes(k) && !confirmed.has(k))
    .filter((k) => involved.has(regionOf[cellOf(draft, k, 0)]!) || involved.has(regionOf[cellOf(draft, k, 1)]!))
    .sort((a, b) => draft.confidence[a]! - draft.confidence[b]! || a - b)
    .slice(0, MAX_POOL)
}

/** The sets of `size` items of `pool`, in order of the pool: the first sets hold the weakest edges. */
function* combinations(pool: readonly number[], size: number, start = 0): Generator<number[]> {
  if (size === 0) {
    yield []
    return
  }
  for (let i = start; i <= pool.length - size; i++) {
    for (const rest of combinations(pool, size - 1, i + 1)) yield [pool[i]!, ...rest]
  }
}

/**
 * The smallest sets of edge flips that make the layout valid: every region has 1 to the largest size cells and no wall is loose.
 * When the walls are right already and only a digit is too big, a suggestion also makes every digit fit its region. Otherwise it
 * prefers the sets after which the digits fit. Fewer flips come first, then fewer digits that do not fit, then the weaker edges
 * (the sum of the scan confidence). The search stops at MAX_FLIPS flips and MAX_NODES layouts, and it never flips an edge that the
 * player set or confirmed with Yes (`confirmed`). It returns no suggestion for a clean draft, and none for a draft that needs more flips.
 */
export function suggestFixes(draft: Draft, confirmed: ReadonlySet<number> = NO_EDGES): Fix[] {
  const first = checkDraft(draft)
  const wallsWrong = first.bigRegions.length + first.looseWalls.length > 0
  if (!wallsWrong && first.badDigits.length === 0) return []
  const pool = candidatePool(draft, confirmed)
  const found: { edges: number[]; bad: number; cost: number }[] = []
  let nodes = 0
  for (let size = 1; size <= MAX_FLIPS && nodes < MAX_NODES; size++) {
    for (const edges of combinations(pool, size)) {
      if (nodes++ >= MAX_NODES) break
      // A set that holds a smaller fix flips an edge that it does not need.
      if (found.some((fix) => fix.edges.every((k) => edges.includes(k)))) continue
      const after = checkDraft(flipped(draft, edges))
      if (after.bigRegions.length + after.looseWalls.length > 0) continue
      if (!wallsWrong && after.badDigits.length > 0) continue
      found.push({
        edges,
        bad: after.badDigits.length,
        cost: edges.reduce((sum, k) => sum + draft.confidence[k]!, 0),
      })
    }
    // One more size only when the smaller sizes gave too few ideas.
    if (found.length >= MAX_SUGGESTIONS) break
  }
  return found
    .sort((a, b) => a.edges.length - b.edges.length || a.bad - b.bad || a.cost - b.cost)
    .slice(0, MAX_SUGGESTIONS)
    .map((fix) => [...fix.edges].sort((a, b) => a - b))
}

/** The draft after the fix: the edges flip, their marks go, and the player owns them, so no later suggestion flips them back. */
export function applyFix(draft: Draft, fix: Fix): Draft {
  return {
    ...flipped(draft, fix),
    unsureEdges: draft.unsureEdges.filter((k) => !fix.includes(k)),
    handEdges: [...draft.handEdges, ...fix.filter((k) => !draft.handEdges.includes(k))],
  }
}
