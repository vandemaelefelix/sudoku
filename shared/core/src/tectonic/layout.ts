/** Cells are numbered row by row: cell = row * cols + col. */
export type Layout = {
  readonly rows: number
  readonly cols: number
  /** The region id of each cell. The ids run from 0 to the region count minus 1. */
  readonly regionOf: readonly number[]
  /** The cells of each region, in ascending order. */
  readonly regions: readonly (readonly number[])[]
}

/** 0 marks an empty cell. A given is 1 to the size of its region. */
export type Puzzle = {
  readonly layout: Layout
  readonly givens: readonly number[]
}

export const MAX_REGION_SIZE = 9

const TOUCHING_STEPS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const

function neighbours(rows: number, cols: number, steps: readonly (readonly [number, number])[]): number[][] {
  const result: number[][] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cells: number[] = []
      for (const [dRow, dCol] of steps) {
        const r = row + dRow
        const c = col + dCol
        if (r >= 0 && r < rows && c >= 0 && c < cols) cells.push(r * cols + c)
      }
      result.push(cells)
    }
  }
  return result
}

/** For each cell, the cells that touch it, diagonals included. Up to 8. */
export function touching(rows: number, cols: number): number[][] {
  return neighbours(rows, cols, TOUCHING_STEPS)
}

/** For each cell, the cells that share an edge with it. Up to 4. */
function orthogonal(rows: number, cols: number): number[][] {
  return neighbours(
    rows,
    cols,
    TOUCHING_STEPS.filter(([dRow, dCol]) => dRow === 0 || dCol === 0),
  )
}

function isConnected(cells: readonly number[], edges: readonly number[][]): boolean {
  const members = new Set(cells)
  const seen = new Set([cells[0]!])
  const todo = [cells[0]!]
  for (let k = 0; k < todo.length; k++) {
    for (const next of edges[todo[k]!]!) {
      if (members.has(next) && !seen.has(next)) {
        seen.add(next)
        todo.push(next)
      }
    }
  }
  return seen.size === members.size
}

/**
 * Checks a layout and builds it. Throws a RangeError when a region id has a gap, a region is not
 * connected through shared edges, or a region holds more than MAX_REGION_SIZE cells. Any grid
 * size is valid when its regions are valid.
 */
export function makeLayout(rows: number, cols: number, regionOf: readonly number[]): Layout {
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) {
    throw new RangeError(`A grid of ${rows} x ${cols} cells is not possible`)
  }
  if (regionOf.length !== rows * cols) {
    throw new RangeError(`The grid has ${rows * cols} cells, not ${regionOf.length}`)
  }
  let count = 0
  for (const id of regionOf) {
    if (!Number.isInteger(id) || id < 0 || id >= regionOf.length)
      throw new RangeError(`The region id ${id} is not valid`)
    count = Math.max(count, id + 1)
  }
  const regions: number[][] = Array.from({ length: count }, () => [])
  regionOf.forEach((id, cell) => regions[id]!.push(cell))
  const edges = orthogonal(rows, cols)
  regions.forEach((cells, id) => {
    if (cells.length === 0) throw new RangeError(`The region ids skip ${id}`)
    if (cells.length > MAX_REGION_SIZE) {
      throw new RangeError(`Region ${id} has ${cells.length} cells, more than ${MAX_REGION_SIZE}`)
    }
    if (!isConnected(cells, edges)) throw new RangeError(`Region ${id} is not connected`)
  })
  return { rows, cols, regionOf: [...regionOf], regions }
}

/**
 * Builds a layout from lists of [row, col] cells. The ids follow the first cell of each region,
 * so the same regions in any order give the same layout.
 */
export function layoutFromRegions(
  rows: number,
  cols: number,
  regions: readonly (readonly (readonly [number, number])[])[],
): Layout {
  const owner = Array.from({ length: rows * cols }, () => -1)
  const lists: number[][] = []
  for (const region of regions) {
    const cells = region.map(([row, col]) => {
      if (!(row >= 0 && row < rows && col >= 0 && col < cols)) {
        throw new RangeError(`The cell (${row}, ${col}) is outside the grid`)
      }
      const cell = row * cols + col
      if (owner[cell] !== -1) throw new RangeError(`The cell (${row}, ${col}) is in two regions`)
      owner[cell] = lists.length
      return cell
    })
    if (cells.length > 0) lists.push(cells)
  }
  if (owner.includes(-1)) throw new RangeError(`The cell ${owner.indexOf(-1)} is in no region`)
  // Scanning the cells in order gives each region its id at its first cell.
  const newId = new Map<number, number>()
  for (const id of owner) if (!newId.has(id)) newId.set(id, newId.size)
  return makeLayout(
    rows,
    cols,
    owner.map((id) => newId.get(id)!),
  )
}

/** The size of the region of the cell. It is also the highest digit the cell takes. */
export function regionSizeOf(layout: Layout, cell: number): number {
  return layout.regions[layout.regionOf[cell]!]!.length
}

/** Throws a RangeError when a given is not 1 to the size of its region. */
export function makePuzzle(layout: Layout, givens: readonly number[]): Puzzle {
  if (givens.length !== layout.rows * layout.cols) {
    throw new RangeError(`The givens have ${givens.length} cells, not ${layout.rows * layout.cols}`)
  }
  givens.forEach((digit, cell) => {
    if (digit !== 0 && !(Number.isInteger(digit) && digit >= 1 && digit <= regionSizeOf(layout, cell))) {
      throw new RangeError(`The given ${digit} in cell ${cell} is outside 1 to ${regionSizeOf(layout, cell)}`)
    }
  })
  return { layout, givens: [...givens] }
}

/** For each cell, the other cells that must hold another digit: the touching cells and the region. */
export function peersOf(
  layout: Layout,
  near: readonly (readonly number[])[] = touching(layout.rows, layout.cols),
): number[][] {
  return near.map((around, cell) => {
    const peers = new Set(around)
    for (const mate of layout.regions[layout.regionOf[cell]!]!) if (mate !== cell) peers.add(mate)
    return [...peers]
  })
}
