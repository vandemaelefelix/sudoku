import {
  blankScan,
  checkDraft,
  draftFromScan,
  layoutOfDraft,
  cellEdges,
  puzzleFromDraft,
  regionOfCells,
  setDigit,
  setGiven,
  setWall,
  toggleWall,
  type ScanData,
} from './correction.utils'

const edge = (r: number, c: number, down: boolean, thick: boolean, confidence = 1) => ({
  r,
  c,
  down,
  thick,
  confidence,
})

// A 2 x 3 grid. Left region: the cells 0, 1, 3, 4. Right region: the cells 2 and 5. Edge order: right then down per cell.
function scan(extra: Partial<ScanData> = {}): ScanData {
  return {
    rows: 2,
    cols: 3,
    edges: [
      edge(0, 0, false, false),
      edge(0, 0, true, false),
      edge(0, 1, false, true, 0.1),
      edge(0, 1, true, false),
      edge(0, 2, true, false),
      edge(1, 0, false, false),
      edge(1, 1, false, true),
    ],
    uncertain: [2],
    givens: [1, 0, 0, 0, 0, 0],
    entries: [0, 2, 0, 0, 0, 1],
    check: [5],
    ...extra,
  }
}

describe('draftFromScan', () => {
  it('turns the givens and the entries into digits with a given flag', () => {
    const draft = draftFromScan(scan())
    expect(draft.digits).toEqual([1, 2, 0, 0, 0, 1])
    expect(draft.given).toEqual([true, false, false, false, false, false])
  })

  it('marks the uncertain edges and the checked cells', () => {
    const draft = draftFromScan(scan())
    expect(draft.unsureEdges).toEqual([2])
    expect(draft.unsureCells).toEqual([5])
  })

  it('accepts a failed scan that has only walls', () => {
    const { givens: _givens, entries: _entries, check: _check, ...walls } = scan()
    const draft = draftFromScan(walls)
    expect(draft.digits).toEqual([0, 0, 0, 0, 0, 0])
  })
})

describe('regionOfCells', () => {
  it('joins the cells that a thin edge connects, and numbers the regions by their first cell', () => {
    expect(regionOfCells(draftFromScan(scan()))).toEqual([0, 0, 1, 0, 0, 1])
  })
})

describe('cellEdges', () => {
  it('finds the right and the bottom edge of each cell', () => {
    const { right, bottom } = cellEdges(draftFromScan(scan()))
    expect(right).toEqual([0, 2, -1, 5, 6, -1])
    expect(bottom).toEqual([1, 3, 4, -1, -1, -1])
  })
})

describe('layoutOfDraft', () => {
  it('lists the cells of each region', () => {
    expect(layoutOfDraft(draftFromScan(scan())).regions).toEqual([
      [0, 1, 3, 4],
      [2, 5],
    ])
  })
})

describe('toggleWall', () => {
  it('removes a wall, so two regions become one, and clears its mark', () => {
    const draft = toggleWall(draftFromScan(scan()), 2)
    expect(regionOfCells(draft)).toEqual([0, 0, 0, 0, 0, 0])
    expect(draft.unsureEdges).toEqual([])
  })

  it('adds walls that split a region', () => {
    const draft = toggleWall(toggleWall(draftFromScan(scan()), 1), 5)
    expect(regionOfCells(draft)).toEqual([0, 0, 1, 2, 0, 1])
  })

  it('does not change the first draft', () => {
    const first = draftFromScan(scan())
    toggleWall(first, 0)
    expect(first.thick[0]).toBe(false)
  })
})

describe('setWall', () => {
  it('sets the state whatever it was, and clears the mark', () => {
    const draft = draftFromScan(scan())
    expect(setWall(draft, 2, true).thick[2]).toBe(true)
    const line = setWall(draft, 2, false)
    expect(line.thick[2]).toBe(false)
    expect(line.unsureEdges).toEqual([])
  })
})

describe('setDigit and setGiven', () => {
  it('sets a digit, keeps the given flag and clears the mark of the cell', () => {
    const draft = setDigit(draftFromScan(scan()), 5, 2)
    expect(draft.digits[5]).toBe(2)
    expect(draft.unsureCells).toEqual([])
  })

  it('toggles a digit between given and mine', () => {
    expect(setGiven(draftFromScan(scan()), 1, true).given[1]).toBe(true)
  })

  it('removes the given flag of an empty cell', () => {
    const draft = setGiven(setDigit(draftFromScan(scan()), 0, 0), 0, true)
    expect(draft.given[0]).toBe(false)
  })
})

describe('checkDraft', () => {
  it('finds nothing wrong in a valid scan', () => {
    expect(checkDraft(draftFromScan(scan()))).toEqual({ bigRegions: [], looseWalls: [], badDigits: [] })
  })

  it('flags a wall that has the same region on both sides', () => {
    // Removing the wall between the two regions leaves the wall between the cells 4 and 5 inside one region.
    expect(checkDraft(toggleWall(draftFromScan(scan()), 2)).looseWalls).toEqual([6])
  })

  it('flags a digit above the size of its region', () => {
    const draft = setDigit(draftFromScan(scan()), 2, 3)
    expect(checkDraft(draft).badDigits).toEqual([2])
  })

  it('takes the digit 5 in a region of 2 cells, and flags it', () => {
    const draft = setDigit(draftFromScan(scan()), 5, 5)
    expect(draft.digits[5]).toBe(5)
    expect(checkDraft(draft).badDigits).toEqual([5])
  })
})

describe('puzzleFromDraft', () => {
  it('builds a core puzzle from the givens, and returns the entries apart', () => {
    const result = puzzleFromDraft(draftFromScan(scan()))
    if (!result.ok) throw new Error('the draft is valid')
    expect(result.puzzle.layout.regions).toEqual([
      [0, 1, 3, 4],
      [2, 5],
    ])
    expect(result.puzzle.givens).toEqual([1, 0, 0, 0, 0, 0])
    expect(result.entries).toEqual([0, 2, 0, 0, 0, 1])
  })

  it('refuses a draft that core rejects', () => {
    const big = draftFromScan({
      rows: 1,
      cols: 10,
      edges: Array.from({ length: 9 }, (_x, c) => ({ r: 0, c, down: false, thick: false, confidence: 1 })),
      uncertain: [],
    })
    expect(puzzleFromDraft(big).ok).toBe(false)
    expect(checkDraft(big).bigRegions).toEqual([0])
  })
})

describe('blankScan', () => {
  it('has one edge to the right and one below per cell, inside the frame, all thin', () => {
    const blank = blankScan(2, 3)
    expect(blank.rows).toBe(2)
    expect(blank.cols).toBe(3)
    // 2 x 3 cells: 2 x 2 edges to the right and 1 x 3 edges below.
    expect(blank.edges).toHaveLength(7)
    expect(blank.edges.every((e) => !e.thick)).toBe(true)
    expect(blank.uncertain).toEqual([])
    expect(draftFromScan(blank).digits).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('lists the edges in the order of the scanner: right, then down, per cell', () => {
    expect(blankScan(2, 2).edges.map(({ r, c, down }) => [r, c, down])).toEqual([
      [0, 0, false],
      [0, 0, true],
      [0, 1, true],
      [1, 0, false],
    ])
  })
})
