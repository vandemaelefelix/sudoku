import type { Rect } from '@/utils/geometry.utils'

/**
 * bar: Retake, the title and the dev menu. title: the large title block under the bar, 0 high in a theme without one.
 * panel: the bottom panel at its smallest, down to the bottom edge. panelInset: the extra side padding of the panel
 * content, so the content keeps the width of the bar and the grid. 0 on an iPhone.
 */
export type CorrectionLayout = { bar: Rect; title: Rect; grid: Rect; panel: Rect; panelInset: number }
