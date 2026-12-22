import { errorMessage } from '@/utils/log.utils'
import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import type { OutputIndex, TfliteModel } from '@/scanner/classifier'
import { decodeScores, toValues } from '@/scanner/tectonic/digits/classifier'
import { readCells } from '@/scanner/tectonic/digits/read'
import type { LatticeScan } from '@/scanner/tectonic/grid/pipeline'
import { DEFAULT_SETTINGS, type Settings } from '@/scanner/tectonic/grid/settings'
import { type EdgeRef, listEdges, measureEdges, type WallLattice } from './edges'
import { type RegionCell, regionsFromThick, splitEdges, UNCERTAIN_SHARE } from './regions'

/** The core layout accepts a region of up to 9 cells (MAX_REGION_SIZE). The scanner may not import core, so it keeps its own copy. */
export const MAX_REGION_CELLS = 9

/** One edge between two cells. confidence: 0..1, low for a dashed, faint or repaired line. The correction step shows low ones first. */
export type WallEdge = EdgeRef & { thick: boolean; confidence: number }

/**
 * Plain data. regions: [row, col] cells, ordered by their first cell: the input of `layoutFromRegions` in core.
 * uncertain: the indexes in `edges` whose confidence is below UNCERTAIN_CONFIDENCE.
 */
export type Walls = {
  rows: number
  cols: number
  regions: RegionCell[][]
  edges: WallEdge[]
  threshold: number
  uncertain: number[]
}

/** An edge below this confidence is in `uncertain`. */
export const UNCERTAIN_CONFIDENCE = 2 * UNCERTAIN_SHARE

/**
 * `walls` is set when the edges were measured, also on failure: the player can toggle walls on it.
 * A failure is: fewer than 2 measurable edges, or a region of more than MAX_REGION_CELLS cells.
 */
export type WallsResult = { ok: true; walls: Walls } | { ok: false; reason: string; walls: Walls | null }

/**
 * The region of every cell from the wall lines of the flat image. Never throws: a lattice that cannot be measured gives `ok: false`.
 * A region is always contiguous and the regions cover every cell, because thin edges join neighbours.
 */
export function readWalls(cv: Cv, flat: Img, lattice: WallLattice, s: Settings = DEFAULT_SETTINGS): WallsResult {
  'worklet'
  try {
    const { rows, cols } = lattice
    const { low: widths, high } = measureEdges(cv, flat, lattice, s)
    const split = splitEdges(widths, rows, cols, high)
    if (split === null) return { ok: false, reason: 'fewer than 2 edges can be measured', walls: null }
    const edges: WallEdge[] = listEdges(rows, cols).map((edge, k) => ({
      ...edge,
      thick: split.thick[k] ?? true,
      confidence: split.confidence[k] ?? 0,
    }))
    const regions = regionsFromThick(split.thick, rows, cols)
    const uncertain: number[] = []
    edges.forEach((edge, k) => {
      if (edge.confidence < UNCERTAIN_CONFIDENCE) uncertain.push(k)
    })
    const walls: Walls = { rows, cols, regions, edges, threshold: split.threshold, uncertain }
    const big = regions.find((region) => region.length > MAX_REGION_CELLS)
    if (big) return { ok: false, reason: `a region has ${big.length} cells, more than ${MAX_REGION_CELLS}`, walls }
    return { ok: true, walls }
  } catch (error) {
    return { ok: false, reason: errorMessage(error), walls: null }
  }
}

/** givens, entries: one number per cell (row by row), 0 = none. check: the cell indexes that the correction step marks. */
export type Board = Walls & { givens: number[]; entries: number[]; check: number[] }

export type BoardResult = { ok: true; board: Board } | { ok: false; reason: string; walls: Walls | null }

/** The digits of a board whose walls are read. Never throws: a failure keeps the walls. */
export function readDigits(
  cv: Cv,
  scan: LatticeScan,
  walls: Walls,
  model: TfliteModel,
  outputs: OutputIndex,
): BoardResult {
  'worklet'
  const { lattice, flat } = scan
  const maxDigit = Array.from<number>({ length: walls.rows * walls.cols }).fill(1)
  for (const region of walls.regions) for (const [r, c] of region) maxDigit[r * walls.cols + c] = region.length
  const read = readCells(cv, flat, lattice, model, outputs)
  if (!read.ok) return { ok: false, reason: read.reason, walls }
  try {
    return { ok: true, board: { ...walls, ...toValues(decodeScores(read.scores, maxDigit)) } }
  } catch (error) {
    return { ok: false, reason: errorMessage(error), walls }
  }
}

/** The walls, then the digits (each cell reads at most its region size). Plain data for the correction step. */
export function readBoard(
  cv: Cv,
  scan: LatticeScan,
  model: TfliteModel,
  outputs: OutputIndex,
  s: Settings = DEFAULT_SETTINGS,
): BoardResult {
  'worklet'
  const { lattice, flat } = scan
  const found = readWalls(
    cv,
    flat,
    { rows: lattice.rows, cols: lattice.cols, V: lattice.V, medianArea: lattice.stats.medianArea },
    s,
  )
  if (!found.ok) return found
  return readDigits(cv, scan, found.walls, model, outputs)
}
