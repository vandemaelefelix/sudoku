import type { CorrectionPanelState } from '@/gameKit/utils/correctionPanel.types'
import type { CorrectedGrid } from './correctionEdit.utils'

export type PanelState = CorrectionPanelState

/**
 * The state of the correction panel. failed: the scanner found no grid. open: the cell in the panel, or null.
 */
export function panelState(failed: boolean, open: number | null): PanelState {
  if (failed) return 'failure'
  return open === null ? 'summary' : 'check'
}

/** The grid is full when no cell is empty, with or without a conflict. */
export function isFull(grid: CorrectedGrid): boolean {
  return grid.givens.every((digit, cell) => digit !== 0 || grid.entries[cell] !== 0)
}
