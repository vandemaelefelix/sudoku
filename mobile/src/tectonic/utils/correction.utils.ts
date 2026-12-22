import {
  makeTectonicLayout,
  makeTectonicPuzzle,
  TECTONIC_MAX_REGION_SIZE,
  type TectonicLayout,
  type TectonicPuzzle,
} from '@sudoku/core'

/**
 * The scan result that the correction step reads. It has the shape of the scanner board, but the game does not import the
 * scanner (SUD-03). A failed scan with measured walls has no digits: it gives only the walls.
 */
export type ScanData = {
  rows: number
  cols: number
  /** One entry per edge between two cells: (r, c) with the cell below (down) or to the right. */
  edges: readonly { r: number; c: number; down: boolean; thick: boolean; confidence: number }[]
  /** The indexes in `edges` that the scanner is not sure of. */
  uncertain: readonly number[]
  givens?: readonly number[] | undefined
  entries?: readonly number[] | undefined
  /** The cells that the scanner marks for a check. */
  check?: readonly number[] | undefined
  /**
   * The paper, straightened to cols x rows equal cells, as RGBA bytes: the check crops cut from it. It stays in memory and never
   * leaves the device (SUD-02). A hand-fixed board has none.
   */
  paper?: { data: Uint8Array; width: number; height: number } | undefined
}

/**
 * The scan as the player edits it. The regions are not stored: they follow from the walls (a region is a set of cells that thin
 * edges join), so the regions stay connected after every tap (TF-50).
 */
export type Draft = {
  rows: number
  cols: number
  edges: readonly { r: number; c: number; down: boolean }[]
  /** One flag per edge: a wall (true) or a thin line (false). */
  thick: readonly boolean[]
  /** One digit per cell, 0 for none. */
  digits: readonly number[]
  /** A printed digit (true) or a digit of the player (false). An empty cell is never a given. */
  given: readonly boolean[]
  /** One scan confidence per edge, 0 to 1. The suggested fix flips the weakest edges first. */
  confidence: readonly number[]
  /** The edges that the player set. The suggested fix leaves them alone. */
  handEdges: readonly number[]
  unsureEdges: readonly number[]
  unsureCells: readonly number[]
}

export function draftFromScan(scan: ScanData): Draft {
  const cells = scan.rows * scan.cols
  const givens = scan.givens ?? []
  const entries = scan.entries ?? []
  return {
    rows: scan.rows,
    cols: scan.cols,
    edges: scan.edges.map(({ r, c, down }) => ({ r, c, down })),
    thick: scan.edges.map((edge) => edge.thick),
    digits: Array.from({ length: cells }, (_x, cell) => givens[cell] || entries[cell] || 0),
    given: Array.from({ length: cells }, (_x, cell) => (givens[cell] ?? 0) !== 0),
    confidence: scan.edges.map((edge) => edge.confidence),
    handEdges: [],
    unsureEdges: [...scan.uncertain],
    unsureCells: [...(scan.check ?? [])],
  }
}

/** For each cell, the index of its edge to the right and of its edge below. -1 at the frame. */
export function cellEdges(draft: Draft): { right: number[]; bottom: number[] } {
  const right = Array.from({ length: draft.rows * draft.cols }, () => -1)
  const bottom = [...right]
  draft.edges.forEach(({ r, c, down }, k) => {
    ;(down ? bottom : right)[r * draft.cols + c] = k
  })
  return { right, bottom }
}

/** The region of each cell. The ids follow the first cell of each region, as in core. */
export function regionOfCells(draft: Pick<Draft, 'rows' | 'cols' | 'edges' | 'thick'>): number[] {
  const { rows, cols } = draft
  const root = Array.from({ length: rows * cols }, (_x, cell) => cell)
  const find = (cell: number): number => {
    while (root[cell] !== cell) {
      root[cell] = root[root[cell]!]!
      cell = root[cell]!
    }
    return cell
  }
  draft.edges.forEach(({ r, c, down }, k) => {
    if (draft.thick[k]) return
    const from = r * cols + c
    root[find(from)] = find(down ? from + cols : from + 1)
  })
  const ids = new Map<number, number>()
  return root.map((_x, cell) => {
    const key = find(cell)
    if (!ids.has(key)) ids.set(key, ids.size)
    return ids.get(key)!
  })
}

/** The player sets an edge to a wall (true) or a thin line (false). The mark of the edge goes. */
export function setWall(draft: Draft, edge: number, thick: boolean): Draft {
  return {
    ...draft,
    thick: draft.thick.map((old, k) => (k === edge ? thick : old)),
    handEdges: draft.handEdges.includes(edge) ? draft.handEdges : [...draft.handEdges, edge],
    unsureEdges: draft.unsureEdges.filter((k) => k !== edge),
  }
}

/** A wall becomes a thin line and the other way round. The mark of the edge goes. */
export function toggleWall(draft: Draft, edge: number): Draft {
  return setWall(draft, edge, !draft.thick[edge])
}

/** Sets the digit of a cell (0 clears it). An empty cell is not a given. The mark of the cell goes. */
export function setDigit(draft: Draft, cell: number, digit: number): Draft {
  return {
    ...draft,
    digits: draft.digits.map((old, n) => (n === cell ? digit : old)),
    given: draft.given.map((old, n) => (n === cell && digit === 0 ? false : old)),
    unsureCells: draft.unsureCells.filter((n) => n !== cell),
  }
}

/** Marks the digit of a cell as printed (true) or as a digit of the player (false). An empty cell stays empty. */
export function setGiven(draft: Draft, cell: number, given: boolean): Draft {
  return { ...draft, given: draft.given.map((old, n) => (n === cell ? given && draft.digits[n] !== 0 : old)) }
}

/** The regions as a layout, without the checks of core: the screen colours and labels regions that are still too big. */
export function layoutOfDraft(draft: Pick<Draft, 'rows' | 'cols' | 'edges' | 'thick'>): TectonicLayout {
  const regionOf = regionOfCells(draft)
  const regions: number[][] = []
  regionOf.forEach((id, cell) => (regions[id] ??= []).push(cell))
  return { rows: draft.rows, cols: draft.cols, regionOf, regions }
}

export type DraftIssues = {
  /** The regions with more than 9 cells. */
  bigRegions: number[]
  /** The edges that are walls with the same region on both sides: they split nothing. */
  looseWalls: number[]
  /** The cells with a digit above the size of their region. */
  badDigits: number[]
}

/** The check after each tap. It reads sizes only: no solver runs (TF-50). */
export function checkDraft(draft: Draft): DraftIssues {
  const regionOf = regionOfCells(draft)
  const size = new Map<number, number>()
  for (const id of regionOf) size.set(id, (size.get(id) ?? 0) + 1)
  const bigRegions = [...size].filter(([, cells]) => cells > TECTONIC_MAX_REGION_SIZE).map(([id]) => id)
  const looseWalls = draft.edges.flatMap(({ r, c, down }, k) => {
    const from = r * draft.cols + c
    return draft.thick[k] && regionOf[from] === regionOf[down ? from + draft.cols : from + 1] ? [k] : []
  })
  const badDigits = draft.digits.flatMap((digit, cell) => (digit > size.get(regionOf[cell]!)! ? [cell] : []))
  return { bigRegions, looseWalls, badDigits }
}

export type PuzzleResult = { ok: true; puzzle: TectonicPuzzle; entries: number[] } | { ok: false }

/** The core puzzle of the draft: the printed digits are the givens. The digits of the player come apart as entries. Core validates the layout. */
export function puzzleFromDraft(draft: Draft): PuzzleResult {
  try {
    const layout = makeTectonicLayout(draft.rows, draft.cols, regionOfCells(draft))
    const puzzle = makeTectonicPuzzle(
      layout,
      draft.digits.map((digit, cell) => (draft.given[cell] ? digit : 0)),
    )
    return { ok: true, puzzle, entries: draft.digits.map((digit, cell) => (draft.given[cell] ? 0 : digit)) }
  } catch (error) {
    if (error instanceof RangeError) return { ok: false }
    throw error
  }
}

/** A board with no walls and no digits, for a scan that found nothing: the player draws the walls by hand. Edge order as the scanner: right, then down, per cell. */
export function blankScan(rows: number, cols: number): ScanData {
  const edges: { r: number; c: number; down: boolean; thick: boolean; confidence: number }[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c < cols - 1) edges.push({ r, c, down: false, thick: false, confidence: 1 })
      if (r < rows - 1) edges.push({ r, c, down: true, thick: false, confidence: 1 })
    }
  }
  return { rows, cols, edges, uncertain: [] }
}
