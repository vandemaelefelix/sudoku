import type { Draft } from '@/tectonic/utils/correction.utils'

/** One thing that the player checks: a cell that the scan is unsure of, or an edge. */
export type CheckItem = { kind: 'cell' | 'edge'; index: number }

/** The check flow, on top of the draft. focus: the item in the panel, or null for the summary state. */
export type CheckState = { focus: CheckItem | null }

export const NO_CHECKS: CheckState = { focus: null }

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

const same = (a: CheckItem | null, b: CheckItem): boolean => a !== null && a.kind === b.kind && a.index === b.index

/** Whether the item has a mark that the player did not answer yet. The draft drops the mark of an answered item. */
export function needsCheck(draft: Draft, item: CheckItem): boolean {
  return (item.kind === 'cell' ? draft.unsureCells : draft.unsureEdges).includes(item.index)
}

/** The next item to check after `after`, in reading order, from the start again at the end. Null when none is left. */
export function nextItem(draft: Draft, after: CheckItem): CheckItem | null {
  const list = checkItems(draft).filter((item) => !same(after, item))
  const key = order(draft, after)
  return list.find((item) => order(draft, item) > key) ?? list[0] ?? null
}

/** Opens the first item to check. */
export function startCheck(draft: Draft, state: CheckState): CheckState {
  const first = checkItems(draft)[0]
  return first === undefined ? state : { focus: first }
}

function focusItem(state: CheckState, item: CheckItem): CheckState {
  return same(state.focus, item) ? closeFocus(state) : { focus: item }
}

/** A tap on the focused cell closes it. */
export function focusCell(state: CheckState, cell: number): CheckState {
  return focusItem(state, { kind: 'cell', index: cell })
}

/** A tap on the focused edge closes it. */
export function focusEdge(state: CheckState, edge: number): CheckState {
  return focusItem(state, { kind: 'edge', index: edge })
}

export function closeFocus(state: CheckState): CheckState {
  return state.focus === null ? state : NO_CHECKS
}

/**
 * The answer on an item moves to the next item to check. The answer on an item that needed no check goes back to the summary.
 * `after` is the draft after the answer, so an answered item no longer counts.
 */
export function moveOn(after: Draft, item: CheckItem, wasUnsure: boolean): CheckState {
  return { focus: wasUnsure ? nextItem(after, item) : null }
}
