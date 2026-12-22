import type { BoardLook, PartIDs } from '@/gameKit/utils/cellView.utils'

/**
 * The correction screen draws the fill of the cells and the lines in layers of its own, so the grid is bare. The digits grow with
 * the cell and fade in with the scan transition. The screen slides the tile of the open cell under the cells.
 */
export const CORRECTION_LOOK: BoardLook = {
  shadeOpacity: 1,
  digitFit: 'scale',
  digitFade: true,
  outerTile: true,
  ring: { inset: 3, radius: 6 },
}

export const CORRECTION_IDS: PartIDs = {
  press: 'correction-press',
  digit: 'correction-cell',
  ring: 'correction-ring',
  fill: 'correction-fill',
  wave: 'correction-wave',
  solution: 'correction-solution',
  hint: 'correction-hint',
  confidence: 'correction-confidence',
}
