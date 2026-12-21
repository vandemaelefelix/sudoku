/** The ring threshold. Provisional: the dev menu slider and the saved scans tune it. Aim: about 3 rings or fewer on a normal scan. */
export const REVIEW_CONFIDENCE = 0.8

/** The range of the ring threshold slider of the dev menu. */
export const THRESHOLD_RANGE = { min: 0.5, max: 0.99 } as const

export { PANEL_HEIGHT } from '@/gameKit/constants/correctionLayout.constants'
