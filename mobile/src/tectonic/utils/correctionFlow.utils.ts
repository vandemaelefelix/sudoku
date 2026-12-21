import type { Draft } from '@/tectonic/utils/correction.utils'

/** One thing that the player checks: a cell that the scan is unsure of, or an edge. */
export type CheckItem = { kind: 'cell' | 'edge'; index: number }

/**
 * The edits of the check flow, on top of the draft. checkedCells and checkedEdges: the items that the player confirmed with Yes.
 * focus: the item in the panel, or null for the summary state. picking: the panel shows the digit pad of the focused cell.
 */
export type CheckState = {
  checkedCells: ReadonlySet<number>
  checkedEdges: ReadonlySet<number>
  focus: CheckItem | null
  picking: boolean
}

export const NO_CHECKS: CheckState = { checkedCells: new Set(), checkedEdges: new Set(), focus: null, picking: false }

/** Reading order: a cell, then the edges that start at it (to its right, then below). */
function order(draft: Draft, item: CheckItem): number {
  if (item.kind === 'cell') return item.index * 3
  const { r, c, down } = draft.edges[item.index]!
  return (r * draft.cols + c) * 3 + (down ? 2 : 1)
}

/** The cells and edges that the scan is unsure of, in reading order. An edge comes after the cell it starts at. */
export function checkItems(draft: Draft): CheckItem[] {
  const items: CheckItem[] = [
    ...draft.unsureCells.map((index): CheckItem => ({ kind: 'cell', index })),
    ...draft.unsureEdges.map((index): CheckItem => ({ kind: 'edge', index })),
  ]
  return items.sort((a, b) => order(draft, a) - order(draft, b))
}

export function isChecked(state: CheckState, item: CheckItem): boolean {
  return (item.kind === 'cell' ? state.checkedCells : state.checkedEdges).has(item.index)
}

const same = (a: CheckItem | null, b: CheckItem): boolean => a !== null && a.kind === b.kind && a.index === b.index

/** The items that still need a check: unsure and neither confirmed nor edited. The draft drops the mark of an edited item. */
export function remainingItems(draft: Draft, state: CheckState): CheckItem[] {
  return checkItems(draft).filter((item) => !isChecked(state, item))
}

/** The next item to check after `after`, in reading order, from the start again at the end. Null when none is left. */
export function nextItem(draft: Draft, state: CheckState, after: CheckItem): CheckItem | null {
  const list = remainingItems(draft, state).filter((item) => !same(after, item))
  const key = order(draft, after)
  return list.find((item) => order(draft, item) > key) ?? list[0] ?? null
}

/** Opens the first item to check, in the check state. */
export function startCheck(draft: Draft, state: CheckState): CheckState {
  const first = remainingItems(draft, state)[0]
  return first === undefined ? state : { ...state, focus: first, picking: false }
}

/** A tap on the focused cell closes it. A sure cell opens on the pad: it has nothing to confirm. The edge in the panel goes. */
export function focusCell(draft: Draft, state: CheckState, cell: number): CheckState {
  const item: CheckItem = { kind: 'cell', index: cell }
  if (same(state.focus, item)) return closeFocus(state)
  const unsure = draft.unsureCells.includes(cell) && !state.checkedCells.has(cell)
  return { ...state, focus: item, picking: !unsure }
}

/** A tap on the focused edge closes it. A sure edge opens on its Wall and Line buttons: it has nothing to confirm. */
export function focusEdge(draft: Draft, state: CheckState, edge: number): CheckState {
  const item: CheckItem = { kind: 'edge', index: edge }
  if (same(state.focus, item)) return closeFocus(state)
  const unsure = draft.unsureEdges.includes(edge) && !state.checkedEdges.has(edge)
  return { ...state, focus: item, picking: !unsure }
}

export function closeFocus(state: CheckState): CheckState {
  return state.focus === null && !state.picking ? state : { ...state, focus: null, picking: false }
}

/** No on a cell: the read is wrong, so the panel shows the pad. */
export function answerNoOnCell(state: CheckState): CheckState {
  return state.focus?.kind === 'cell' ? { ...state, picking: true } : state
}

/**
 * The answer on an item moves to the next item to check. The answer on an item that needed no check goes back to the summary.
 * `after` is the draft after the answer, so an edited item no longer counts.
 */
export function moveOn(after: Draft, state: CheckState, item: CheckItem, wasUnsure: boolean): CheckState {
  const focus = wasUnsure ? nextItem(after, state, item) : null
  return { ...state, focus, picking: false }
}

/** Yes: the read is right. The mark goes. This does not move the focus: call moveOn after it. */
export function markChecked(state: CheckState, item: CheckItem): CheckState {
  if (item.kind === 'cell') return { ...state, checkedCells: new Set(state.checkedCells).add(item.index) }
  return { ...state, checkedEdges: new Set(state.checkedEdges).add(item.index) }
}

/** Whether the item has a mark that the player did not answer yet. */
export function needsCheck(draft: Draft, state: CheckState, item: CheckItem): boolean {
  const marked = item.kind === 'cell' ? draft.unsureCells.includes(item.index) : draft.unsureEdges.includes(item.index)
  return marked && !isChecked(state, item)
}
