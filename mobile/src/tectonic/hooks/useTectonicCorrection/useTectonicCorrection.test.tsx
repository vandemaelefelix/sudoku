import { act, renderHook } from '@testing-library/react-native'
import type { ScanData } from '@/tectonic/utils/correction.utils'
import { useTectonicCorrection } from './useTectonicCorrection'

const mockPlay = jest.fn()
jest.mock('@/preferences/hooks/useHaptics', () => ({
  useHaptics: () => ({ on: true, setOn: jest.fn(), play: mockPlay }),
}))

const edge = (r: number, c: number, down: boolean, thick: boolean, confidence = 1) => ({
  r,
  c,
  down,
  thick,
  confidence,
})

// 2 x 3 cells. Left region: the cells 0, 1, 3, 4. Right region: the cells 2 and 5. The wall between them is edge 2 (unsure) and 6.
// The cell 5 is marked for a check. The givens have one solution.
const scan: ScanData = {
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
  givens: [1, 3, 1, 2, 0, 0],
  check: [5],
}

const open = (gate = true, onDone?: jest.Mock) => renderHook(() => useTectonicCorrection(scan, { gate, onDone }))

const broken = () => {
  const hook = open(true, jest.fn())
  // A line at the edge 2 leaves the wall of the edge 6 with the same region on both sides.
  act(() => hook.result.current.actions.selectEdge(2))
  act(() => hook.result.current.actions.setWall(false))
  act(() => hook.result.current.actions.close())
  return hook
}

it('counts the unsure cells and edges together, in reading order', () => {
  const { result } = open()
  expect(result.current.toCheck).toBe(2)
  expect(result.current.flow).toEqual([
    { kind: 'edge', index: 2 },
    { kind: 'cell', index: 5 },
  ])
})

it('keeps a wall that the player confirms, and goes on to the next item', () => {
  const { result } = open()
  act(() => result.current.actions.startCheck())
  expect(result.current.checks.focus).toEqual({ kind: 'edge', index: 2 })
  act(() => result.current.actions.yes())
  expect(result.current.draft.thick[2]).toBe(true)
  expect(result.current.toCheck).toBe(1)
  expect(result.current.checks.focus).toEqual({ kind: 'cell', index: 5 })
})

it('flips a wall that the player rejects', () => {
  const { result } = open()
  act(() => result.current.actions.startCheck())
  act(() => result.current.actions.no())
  expect(result.current.draft.thick[2]).toBe(false)
  // The regions join, so the other wall between them splits nothing.
  expect(result.current.issues.looseWalls).toEqual([6])
  expect(result.current.checks.focus).toEqual({ kind: 'cell', index: 5 })
})

it('opens the pad on No for a cell, and a digit ends the check', () => {
  const { result } = open()
  act(() => result.current.actions.startCheck())
  act(() => result.current.actions.yes())
  act(() => result.current.actions.no())
  expect(result.current.checks.picking).toBe(true)
  act(() => result.current.actions.setDigit(2))
  expect(result.current.draft.digits[5]).toBe(2)
  expect(result.current.toCheck).toBe(0)
  expect(result.current.checks.focus).toBeNull()
})

it('changes only the kind of a digit with setGiven, and keeps the cell open', () => {
  const { result } = open()
  act(() => result.current.actions.selectCell(0))
  expect(result.current.draft.given[0]).toBe(true)
  act(() => result.current.actions.setGiven(false))
  expect(result.current.draft.given[0]).toBe(false)
  expect(result.current.draft.digits[0]).toBe(1)
  expect(result.current.checks).toMatchObject({ focus: { kind: 'cell', index: 0 }, picking: true })
})

it('does not suggest a flip for a wall that the player confirmed', () => {
  const hook = open(true, jest.fn())
  act(() => hook.result.current.actions.startCheck())
  act(() => hook.result.current.actions.yes())
  act(() => hook.result.current.actions.close())
  expect(hook.result.current.checks.checkedEdges.has(2)).toBe(true)
  // A wall by hand inside the left region breaks the layout, so the summary offers a fix.
  act(() => hook.result.current.actions.selectEdge(1))
  act(() => hook.result.current.actions.setWall(true))
  act(() => hook.result.current.actions.close())
  act(() => hook.result.current.actions.startFix())
  expect(hook.result.current.fix).not.toBeNull()
  expect(hook.result.current.fix!.edges).not.toContain(2)
  expect(hook.result.current.fix!.edges).not.toContain(1)
})

it('opens a sure cell on the pad and returns to the summary after the digit', () => {
  const { result } = open()
  act(() => result.current.actions.selectCell(0))
  expect(result.current.checks).toMatchObject({ focus: { kind: 'cell', index: 0 }, picking: true })
  act(() => result.current.actions.setDigit(3))
  expect(result.current.checks.focus).toBeNull()
  expect(result.current.draft.digits[0]).toBe(3)
})

describe('the play gate', () => {
  it('runs on the summary and opens Play with the level and the solution', () => {
    const { result } = open(true, jest.fn())
    expect(result.current.play.block).toBeNull()
    expect(result.current.play.canPlay).toBe(true)
    expect(result.current.play.level).not.toBeNull()
    act(() => result.current.actions.toggleSolution())
    expect(result.current.play.solution).toHaveLength(6)
  })

  it('stays off while the gate is off or an item is open', () => {
    expect(open(false, jest.fn()).result.current.play.canPlay).toBe(false)
    const { result } = open(true, jest.fn())
    act(() => result.current.actions.startCheck())
    expect(result.current.play.canPlay).toBe(false)
  })

  it('drops the solution at the next edit', () => {
    const { result } = open(true, jest.fn())
    act(() => result.current.actions.toggleSolution())
    act(() => result.current.actions.selectEdge(2))
    act(() => result.current.actions.setWall(false))
    expect(result.current.play.solution).toBeNull()
  })

  it('blocks Play for a layout issue', () => {
    const { result } = open(true, jest.fn())
    act(() => result.current.actions.selectEdge(2))
    act(() => result.current.actions.setWall(false))
    expect(result.current.issues.looseWalls).toEqual([6])
    expect(result.current.clean).toBe(false)
    expect(result.current.play.canPlay).toBe(false)
  })

  describe('the suggested fix', () => {
    it('offers nothing for a clean draft', () => {
      expect(open(true, jest.fn()).result.current.canSuggest).toBe(false)
    })

    it('offers a fix for a layout issue, and shows it on request', () => {
      const { result } = broken()
      expect(result.current.canSuggest).toBe(true)
      expect(result.current.fix).toBeNull()
      act(() => result.current.actions.startFix())
      expect(result.current.fix).toMatchObject({ index: 0 })
      expect(result.current.fix!.edges).not.toContain(2)
    })

    it('cycles with next, and closes', () => {
      const { result } = broken()
      act(() => result.current.actions.startFix())
      const first = result.current.fix!.edges
      expect(result.current.fix!.total).toBeGreaterThan(1)
      act(() => result.current.actions.nextFix())
      expect(result.current.fix!.index).toBe(1)
      expect(result.current.fix!.edges).not.toEqual(first)
      act(() => result.current.actions.closeFix())
      expect(result.current.fix).toBeNull()
    })

    it('applies all the flips as one edit and ends with no wall issue', () => {
      const { result } = broken()
      act(() => result.current.actions.startFix())
      const { edges: flips } = result.current.fix!
      act(() => result.current.actions.applyFix())
      expect(result.current.fix).toBeNull()
      expect(result.current.issues.looseWalls).toEqual([])
      expect(result.current.issues.bigRegions).toEqual([])
      for (const flip of flips) expect(result.current.draft.handEdges).toContain(flip)
    })

    it('drops the suggestion when the player selects a cell', () => {
      const { result } = broken()
      act(() => result.current.actions.startFix())
      act(() => result.current.actions.selectCell(0))
      expect(result.current.fix).toBeNull()
    })
  })

  it('selects an edge, sets it by button and changes nothing on the tap', () => {
    const { result } = open(true, jest.fn())
    act(() => result.current.actions.selectEdge(0))
    expect(result.current.checks.focus).toEqual({ kind: 'edge', index: 0 })
    expect(result.current.checks.picking).toBe(true)
    expect(result.current.draft.thick[0]).toBe(false)
    act(() => result.current.actions.setWall(true))
    expect(result.current.draft.thick[0]).toBe(true)
    expect(result.current.checks.focus).toEqual({ kind: 'edge', index: 0 })
    act(() => result.current.actions.selectEdge(0))
    expect(result.current.checks.focus).toBeNull()
  })

  it('lets a digit above the size of its region in, and reports it', () => {
    const { result } = open(true, jest.fn())
    act(() => result.current.actions.selectCell(2))
    act(() => result.current.actions.setDigit(5))
    expect(result.current.draft.digits[2]).toBe(5)
    expect(result.current.issues.badDigits).toEqual([2])
  })

  it('hands the puzzle to onDone and keeps the reason until the next edit', async () => {
    const onDone = jest.fn().mockResolvedValue('several')
    const { result } = open(true, onDone)
    await act(async () => result.current.actions.play())
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(result.current.play.startBlock).toBe('several')
    expect(result.current.play.checking).toBe(false)
    act(() => result.current.actions.selectCell(0))
    act(() => result.current.actions.setDigit(3))
    expect(result.current.play.startBlock).toBeNull()
  })
})

// Same 2 x 3 layout as `scan`. Solution: 1 3 1 / 2 4 2.
const fullScan = (over: Partial<ScanData> = {}): ScanData => ({
  ...scan,
  uncertain: [],
  check: [],
  givens: [1, 3, 1, 2, 0, 0],
  entries: [0, 0, 0, 0, 4, 2],
  ...over,
})
const openFull = (over: Partial<ScanData> = {}, gate = true, onDone?: jest.Mock) =>
  renderHook(() => useTectonicCorrection(fullScan(over), { gate, onDone }))

describe('the full grid check and celebration', () => {
  beforeEach(() => mockPlay.mockClear())

  it('offers Check for a full grid and keeps it off during the transition', () => {
    expect(openFull({}, false).result.current.fullGrid).toBeNull()
    const { result } = openFull({}, true, jest.fn())
    expect(result.current.fullGrid).toEqual({ phase: 'ready', count: 0 })
    expect(result.current.play.canPlay).toBe(false)
    expect(result.current.play.block).toBe('full')
    expect(result.current.conflictCells.size).toBe(0)
  })

  it('solves, pulses and plays the success haptic once, even when opening and closing a cell', () => {
    const { result } = openFull()
    act(() => result.current.actions.verify())
    expect(result.current.fullGrid).toEqual({ phase: 'solved', count: 0 })
    expect(result.current.solved).toBe(true)
    expect(result.current.celebrated).toBe(true)
    expect(mockPlay.mock.calls.filter(([name]) => name === 'success')).toHaveLength(1)
    act(() => result.current.actions.selectCell(4))
    act(() => result.current.actions.selectCell(4))
    expect(result.current.celebrated).toBe(true)
    expect(mockPlay.mock.calls.filter(([name]) => name === 'success')).toHaveLength(1)
  })

  it('marks wrong entries after Check, shows hints, and solves when fixed', () => {
    const { result } = openFull({ entries: [0, 0, 0, 0, 1, 2] })
    expect(result.current.conflictCells.size).toBe(0)
    expect(result.current.hints).toEqual({})
    act(() => result.current.actions.verify())
    expect(result.current.fullGrid).toEqual({ phase: 'wrong', count: 1 })
    expect(result.current.hints).toEqual({ 4: 4 })
    expect([...result.current.conflictCells]).toEqual([4])
    act(() => result.current.actions.selectCell(4))
    act(() => result.current.actions.setDigit(4))
    expect(result.current.solved).toBe(true)
    expect(result.current.celebrated).toBe(true)
    expect(result.current.hints).toEqual({})
  })

  it('marks conflicting cells as clash when the printed digits have no unique solution', () => {
    const { result } = openFull({ givens: [0, 0, 0, 0, 0, 0], entries: [1, 3, 1, 2, 1, 2] })
    act(() => result.current.actions.verify())
    expect(result.current.fullGrid?.phase).toBe('clash')
    expect(result.current.fullGrid!.count).toBeGreaterThan(0)
    expect(result.current.conflictCells.has(4)).toBe(true)
    expect(result.current.hints).toEqual({})
  })

  it('counts conflicting printed digits before Check', () => {
    const { result } = openFull({ givens: [1, 3, 1, 2, 1, 2], entries: [0, 0, 0, 0, 0, 0] })
    expect(result.current.conflictCount).toBeGreaterThan(0)
    expect(result.current.conflictCells.has(4)).toBe(true)
  })

  it('brings Play back when an edit empties a cell', () => {
    const { result } = openFull({}, true, jest.fn())
    act(() => result.current.actions.verify())
    act(() => result.current.actions.selectCell(4))
    act(() => result.current.actions.setDigit(0))
    expect(result.current.fullGrid).toBeNull()
    expect(result.current.play.canPlay).toBe(true)
  })
})
