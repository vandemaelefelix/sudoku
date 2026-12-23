import { draftFromScan, type ScanData } from './correction.utils'
import {
  checkItems,
  closeFocus,
  focusCell,
  focusEdge,
  moveOn,
  needsCheck,
  NO_CHECKS,
  nextItem,
  startCheck,
} from './correctionFlow.utils'
import { setDigit, setWall } from './correction.utils'

const edge = (r: number, c: number, down: boolean, thick = false) => ({ r, c, down, thick, confidence: 1 })

// 2 x 3 cells. Edges in scanner order: 0 (0,0) right, 1 (0,0) down, 2 (0,1) right, 3 (0,1) down, 4 (0,2) down, 5 (1,0) right, 6 (1,1) right.
const scan: ScanData = {
  rows: 2,
  cols: 3,
  edges: [
    edge(0, 0, false),
    edge(0, 0, true),
    edge(0, 1, false, true),
    edge(0, 1, true),
    edge(0, 2, true),
    edge(1, 0, false),
    edge(1, 1, false, true),
  ],
  uncertain: [2, 5],
  check: [4, 1],
}
const draft = draftFromScan(scan)

describe('checkItems', () => {
  it('lists the cells and the edges in reading order, an edge after the cell it starts at', () => {
    expect(checkItems(draft)).toEqual([
      { kind: 'cell', index: 1 },
      { kind: 'edge', index: 2 },
      { kind: 'edge', index: 5 },
      { kind: 'cell', index: 4 },
    ])
  })
})

describe('the flow', () => {
  it('starts at the first item and moves on in reading order, from the start again at the end', () => {
    expect(startCheck(draft, NO_CHECKS).focus).toEqual({ kind: 'cell', index: 1 })
    let after = setDigit(draft, 1, draft.digits[1]!)
    expect(nextItem(after, { kind: 'cell', index: 1 })).toEqual({ kind: 'edge', index: 2 })
    after = setWall(after, 2, true)
    expect(nextItem(after, { kind: 'edge', index: 5 })).toEqual({ kind: 'cell', index: 4 })
  })

  it('stops counting an item once the player answered it', () => {
    const after = setWall(draft, 2, true)
    expect(checkItems(after)).toHaveLength(3)
    expect(needsCheck(after, { kind: 'edge', index: 2 })).toBe(false)
    expect(needsCheck(draft, { kind: 'edge', index: 2 })).toBe(true)
  })

  it('goes back to the summary after an answer on an item that needed no check', () => {
    expect(moveOn(draft, { kind: 'cell', index: 0 }, false)).toEqual(NO_CHECKS)
  })

  it('moves on to the next item after an answer on an item that needed a check', () => {
    const after = setDigit(draft, 1, 0)
    expect(moveOn(after, { kind: 'cell', index: 1 }, true).focus).toEqual({ kind: 'edge', index: 2 })
  })

  it('returns null when nothing is left', () => {
    const after = setWall(setWall(setDigit(setDigit(draft, 1, 0), 4, 0), 2, true), 5, false)
    expect(nextItem(after, { kind: 'cell', index: 1 })).toBeNull()
    expect(startCheck(after, NO_CHECKS)).toBe(NO_CHECKS)
  })
})

describe('the focus', () => {
  it('closes the cell on a second tap', () => {
    const open = focusCell(NO_CHECKS, 1)
    expect(open.focus).toEqual({ kind: 'cell', index: 1 })
    expect(focusCell(open, 1)).toEqual(NO_CHECKS)
    expect(closeFocus(NO_CHECKS)).toBe(NO_CHECKS)
  })

  it('closes the edge on a second tap, and an edge and a cell replace each other', () => {
    const open = focusEdge(NO_CHECKS, 0)
    expect(focusEdge(open, 0)).toEqual(NO_CHECKS)
    expect(focusCell(open, 0).focus).toEqual({ kind: 'cell', index: 0 })
    expect(focusEdge(focusCell(NO_CHECKS, 0), 0).focus).toEqual({ kind: 'edge', index: 0 })
  })
})
