import { CUSTOM_SIDE_MAX, CUSTOM_SIDE_MIN } from '@/home/constants/customTectonic.constants'
import {
  HALF_CURVE,
  LINE_DELAY_MS,
  LINE_MS,
  MIN_HALF_SHARE,
  RING_STAGGERS,
  STAGGER_MAX_MS,
  STAGGER_SPAN_MS,
  TINT_MS,
} from '@/home/constants/boardPreview.constants'
import type { AreaLayout } from '@/home/utils/areaPreview.utils'

/**
 * Half the longer side of the board, in points, for a side of `side` cells. maxHalf: the half of the largest board.
 * It grows faster for small sides, so a small grid is not tiny.
 */
export function halfFor(side: number, maxHalf: number): number {
  const share = (side - CUSTOM_SIDE_MIN) / (CUSTOM_SIDE_MAX - CUSTOM_SIDE_MIN)
  const minHalf = maxHalf * MIN_HALF_SHARE
  return minHalf + (maxHalf - minHalf) * share ** (1 / HALF_CURVE)
}

/** The side in cells that fits half a board of `half` points: the inverse of halfFor, rounded and within the limits. */
export function sideFor(half: number, maxHalf: number): number {
  const minHalf = maxHalf * MIN_HALF_SHARE
  const share = Math.max(0, Math.min(1, (half - minHalf) / (maxHalf - minHalf)))
  return Math.round(CUSTOM_SIDE_MIN + (CUSTOM_SIDE_MAX - CUSTOM_SIDE_MIN) * share ** HALF_CURVE)
}

/** The side of a cell of a rows x cols board, in points. */
export function cellSide(rows: number, cols: number, maxHalf: number): number {
  const side = Math.max(rows, cols)
  return (2 * halfFor(side, maxHalf)) / side
}

/** The cells at one distance from the middle of the grid. */
export type RingGroup = {
  /** The distance from the middle, in cells, in steps of half a cell. */
  ring: number
  cells: { cell: number; tint: number }[]
  /** The walls on the right and below these cells: x0, y0, x1, y1 in cells. */
  walls: (readonly [number, number, number, number])[]
}

/** The cells and walls of an example in rings, the nearest first. Half a cell is about one frame of the wave. */
export function ringGroups(layout: AreaLayout, tints: readonly number[]): RingGroup[] {
  const { rows, cols, regionOf } = layout
  const groups = new Map<number, RingGroup>()
  for (let cell = 0; cell < rows * cols; cell++) {
    const row = Math.floor(cell / cols)
    const col = cell % cols
    const ring = Math.round(Math.hypot(row - (rows - 1) / 2, col - (cols - 1) / 2) * 2) / 2
    const group = groups.get(ring) ?? { ring, cells: [], walls: [] }
    groups.set(ring, group)
    const region = regionOf[cell]!
    group.cells.push({ cell, tint: tints[region]! })
    if (col + 1 < cols && regionOf[cell + 1] !== region) group.walls.push([col + 1, row, col + 1, row + 1])
    if (row + 1 < rows && regionOf[cell + cols] !== region) group.walls.push([col, row + 1, col + 1, row + 1])
  }
  return [...groups.values()].sort((a, b) => a.ring - b.ring)
}

/** Milliseconds between two rings, per cell of distance before RING_STAGGERS. Larger grids take shorter steps. */
export function waveStagger(rows: number, cols: number): number {
  return Math.min(STAGGER_MAX_MS, STAGGER_SPAN_MS / (rows + cols))
}

function clamp01(value: number): number {
  'worklet'
  return Math.max(0, Math.min(1, value))
}

/** The opacity of the tints of a ring, `time` ms after the wave starts. */
export function tintAlpha(time: number, ring: number, stagger: number): number {
  'worklet'
  return clamp01((time - ring * stagger * RING_STAGGERS) / TINT_MS)
}

/** The drawn share of the walls of a ring. It starts after the tints, so the lines run behind the colour. */
export function lineProgress(time: number, ring: number, stagger: number): number {
  'worklet'
  return clamp01((time - LINE_DELAY_MS - ring * stagger * RING_STAGGERS) / LINE_MS)
}

/** The time until the farthest ring shows in full, in ms. */
export function waveLength(maxRing: number, stagger: number): number {
  return Math.ceil(maxRing * stagger * RING_STAGGERS + Math.max(TINT_MS, LINE_DELAY_MS + LINE_MS))
}
