import { draftFromScan, type ScanData } from './correction.utils'
import {
  answerNoOnCell,
  checkItems,
  closeFocus,
  focusCell,
  focusEdge,
  markChecked,
  moveOn,
  needsCheck,
  NO_CHECKS,
  nextItem,
  remainingItems,
  startCheck,
} from './correctionFlow.utils'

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
    let state = startCheck(draft, NO_CHECKS)
    expect(state.focus).toEqual({ kind: 'cell', index: 1 })
    state = markChecked(state, state.focus!)
    const second = nextItem(draft, state, { kind: 'cell', index: 1 })
    expect(second).toEqual({ kind: 'edge', index: 2 })
    state = markChecked({ ...state, focus: second }, second!)
    expect(nextItem(draft, state, { kind: 'edge', index: 5 })).toEqual({ kind: 'cell', index: 4 })
  })

  it('counts an item once the player confirmed it', () => {
    const state = markChecked(NO_CHECKS, { kind: 'edge', index: 2 })
    expect(remainingItems(draft, state)).toHaveLength(3)
    expect(needsCheck(draft, state, { kind: 'edge', index: 2 })).toBe(false)
  })

  it('goes back to the summary after an answer on an item that needed no check', () => {
    const state = { ...NO_CHECKS, focus: { kind: 'cell', index: 0 } as const, picking: true }
    expect(moveOn(draft, state, state.focus, false)).toEqual({ ...NO_CHECKS })
  })

  it('moves on to the next item after an answer on an item that needed a check', () => {
    const focus = { kind: 'cell', index: 1 } as const
    const state = markChecked({ ...NO_CHECKS, focus }, focus)
    expect(moveOn(draft, state, focus, true).focus).toEqual({ kind: 'edge', index: 2 })
  })

  it('returns null when nothing is left', () => {
    let state = NO_CHECKS
    for (const item of checkItems(draft)) state = markChecked(state, item)
    expect(nextItem(draft, state, { kind: 'cell', index: 1 })).toBeNull()
    expect(startCheck(draft, state)).toBe(state)
  })
})

describe('the focus', () => {
  it('opens a sure cell on the pad and an unsure cell on the question', () => {
    expect(focusCell(draft, NO_CHECKS, 0)).toMatchObject({ focus: { kind: 'cell', index: 0 }, picking: true })
    expect(focusCell(draft, NO_CHECKS, 1)).toMatchObject({ focus: { kind: 'cell', index: 1 }, picking: false })
  })

  it('closes the cell on a second tap, and No opens the pad', () => {
    const open = focusCell(draft, NO_CHECKS, 1)
    expect(answerNoOnCell(open).picking).toBe(true)
    expect(focusCell(draft, open, 1)).toEqual(NO_CHECKS)
    expect(closeFocus(NO_CHECKS)).toBe(NO_CHECKS)
  })

  it('opens a sure edge on its buttons and an unsure edge on the question', () => {
    expect(focusEdge(draft, NO_CHECKS, 0)).toMatchObject({ focus: { kind: 'edge', index: 0 }, picking: true })
    expect(focusEdge(draft, NO_CHECKS, 2)).toMatchObject({ focus: { kind: 'edge', index: 2 }, picking: false })
    expect(focusEdge(draft, markChecked(NO_CHECKS, { kind: 'edge', index: 2 }), 2).picking).toBe(true)
  })

  it('closes the edge on a second tap, and an edge and a cell replace each other', () => {
    const open = focusEdge(draft, NO_CHECKS, 0)
    expect(focusEdge(draft, open, 0)).toEqual(NO_CHECKS)
    expect(focusCell(draft, open, 0).focus).toEqual({ kind: 'cell', index: 0 })
    expect(focusEdge(draft, focusCell(draft, NO_CHECKS, 0), 0).focus).toEqual({ kind: 'edge', index: 0 })
  })

  it('keeps No on an edge as it is: the screen flips the wall', () => {
    const state = { ...NO_CHECKS, focus: { kind: 'edge', index: 2 } as const }
    expect(answerNoOnCell(state)).toBe(state)
  })
})
