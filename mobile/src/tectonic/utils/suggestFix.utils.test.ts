import { checkDraft, type Draft, draftFromScan, setWall } from './correction.utils'
import { applyFix, MAX_FLIPS, MAX_SUGGESTIONS, suggestFixes } from './suggestFix.utils'

/**
 * A made-up board. `rows` draws the regions with one letter per cell. An edge is a wall where the letters differ. `lines` turns
 * walls into lines, so a layout can be wrong on purpose. `conf` sets the confidence of an edge by its index. Edge order as the
 * scanner: right, then down, per cell.
 */
function board(
  rows: readonly string[],
  {
    lines = [],
    walls = [],
    conf = {},
    digits = [],
  }: {
    lines?: readonly number[]
    walls?: readonly number[]
    conf?: Record<number, number>
    digits?: readonly number[]
  } = {},
): Draft {
  const cols = rows[0]!.length
  const edges: { r: number; c: number; down: boolean; thick: boolean; confidence: number }[] = []
  rows.forEach((line, r) => {
    for (let c = 0; c < cols; c++) {
      if (c < cols - 1) edges.push({ r, c, down: false, thick: line[c] !== line[c + 1], confidence: 0.9 })
      if (r < rows.length - 1) edges.push({ r, c, down: true, thick: line[c] !== rows[r + 1]![c], confidence: 0.9 })
    }
  })
  edges.forEach((edge, k) => {
    if (lines.includes(k)) edge.thick = false
    if (walls.includes(k)) edge.thick = true
    edge.confidence = conf[k] ?? edge.confidence
  })
  return draftFromScan({ rows: rows.length, cols, edges, uncertain: [], givens: digits })
}

const ROW10 = 'AAAAABBBBB'

describe('suggestFixes', () => {
  it('suggests nothing for a valid draft', () => {
    expect(suggestFixes(board([ROW10]))).toEqual([])
  })

  it('suggests the weak edge that merged two regions into a region that is too big', () => {
    // The wall between the cells 4 and 5 (edge 4) was read as a line, with low confidence.
    const draft = board([ROW10], { lines: [4], conf: { 4: 0.2 } })
    expect(checkDraft(draft).bigRegions).toHaveLength(1)
    expect(suggestFixes(draft)[0]).toEqual([4])
  })

  it('never flips an edge that the player confirmed with Yes', () => {
    const draft = board([ROW10], { lines: [4], conf: { 4: 0.2 } })
    expect(suggestFixes(draft)[0]).toEqual([4])
    for (const fix of suggestFixes(draft, new Set([4]))) expect(fix).not.toContain(4)
  })

  it('ranks the weak edges first among the single flips', () => {
    const draft = board([ROW10], { lines: [4], conf: { 4: 0.6, 7: 0.1 } })
    // A wall at edge 7 splits 8 and 2 cells: valid too, and weaker.
    expect(suggestFixes(draft).slice(0, 2)).toEqual([[7], [4]])
  })

  it('returns the suggestions with the fewest flips first', () => {
    const [first, ...rest] = suggestFixes(board([ROW10], { lines: [4] }))
    expect(first).toHaveLength(1)
    expect(rest.every((fix) => fix.length >= first!.length)).toBe(true)
  })

  it('suggests the loose wall when it is the weakest edge', () => {
    // 2 x 2: the wall between the cells 0 and 1 (edge 0) has the same region on both sides.
    const draft = board(['AB', 'AA'], { lines: [2], conf: { 0: 0.2 } })
    expect(checkDraft(draft).looseWalls).toEqual([0])
    expect(suggestFixes(draft)[0]).toEqual([0])
  })

  it('suggests a wall that cuts the loop when that edge is the weakest', () => {
    // Cutting the line between the cells 1 and 3 (edge 2) leaves the cell 1 alone, so the wall of edge 0 is no longer loose.
    const draft = board(['AB', 'AA'], { lines: [2], conf: { 0: 0.95, 2: 0.1 } })
    expect(suggestFixes(draft)[0]).toEqual([2])
  })

  it('finds a fix of two flips', () => {
    const draft = board(['A'.repeat(20)], { conf: { 8: 0.1, 17: 0.1 } })
    expect(suggestFixes(draft)[0]).toEqual([8, 17])
    expect(applyFix(draft, [8, 17])).toMatchObject({ thick: expect.any(Array) })
    expect(checkDraft(applyFix(draft, [8, 17])).bigRegions).toEqual([])
  })

  it('returns no suggestion when more than the cap of flips is needed', () => {
    // 40 cells in one region need 4 walls at least.
    expect(MAX_FLIPS).toBe(3)
    expect(suggestFixes(board(['A'.repeat(40)]))).toEqual([])
  })

  it('returns at most the cap of suggestions', () => {
    const fixes = suggestFixes(board([ROW10], { lines: [4] }))
    expect(fixes.length).toBeLessThanOrEqual(MAX_SUGGESTIONS)
    expect(fixes.length).toBeGreaterThan(1)
  })

  it('never flips an edge that the player set', () => {
    let draft = board([ROW10], { lines: [4], conf: { 4: 0.1 } })
    draft = setWall(draft, 4, false)
    const fixes = suggestFixes(draft)
    expect(fixes.length).toBeGreaterThan(0)
    for (const fix of fixes) expect(fix).not.toContain(4)
  })

  it('suggests the merge that makes a digit fit its region', () => {
    // The digit 3 sits in a region of 2 cells. Removing the weak wall right of it joins the third cell.
    const draft = board(['AAB'], { digits: [0, 3, 0], conf: { 1: 0.2 } })
    expect(checkDraft(draft).badDigits).toEqual([1])
    expect(suggestFixes(draft)).toEqual([[1]])
  })

  it('keeps a layout fix that leaves a digit too big, but ranks the one that fits first', () => {
    // Any wall splits the 10 cells. The digit 7 fits only a region of 7 or more.
    const digits = [0, 0, 0, 0, 0, 0, 7, 0, 0, 0]
    const draft = board([ROW10], { lines: [4], digits, conf: { 4: 0.5 } })
    const first = suggestFixes(draft)[0]!
    const after = checkDraft(applyFix(draft, first))
    expect(after.badDigits).toEqual([])
    // The weak wall at the edge 4 would split 5 and 5, and the 7 would not fit.
    expect(first).not.toEqual([4])
  })

  // A time limit fails on a busy machine. It applies with `just test-speed` and before production (ADR-010).
  const limitMs = process.env.SPEED_TESTS ? 250 : Infinity

  it('runs in a few milliseconds on a 10 x 10 board', () => {
    const draft = board(Array.from({ length: 10 }, () => 'A'.repeat(10)))
    const start = Date.now()
    suggestFixes(draft)
    expect(Date.now() - start).toBeLessThan(limitMs)
  })
})

describe('applyFix', () => {
  it('flips the edges, clears their marks, and keeps them as set by the player', () => {
    const draft = { ...board([ROW10], { lines: [4] }), unsureEdges: [4] }
    const fixed = applyFix(draft, [4])
    expect(fixed.thick[4]).toBe(true)
    expect(fixed.unsureEdges).toEqual([])
    expect(fixed.handEdges).toEqual([4])
    expect(checkDraft(fixed)).toEqual({ bigRegions: [], looseWalls: [], badDigits: [] })
  })
})
