import { useMemo } from 'react'
import type { CellReveal } from '@/gameKit/utils/cellView.utils'
import { digitAlpha, ringsAt, shiftOf, type SweepTiming } from '@/scan/utils/transition.utils'

/**
 * The reveal of the Sudoku correction cells, from the transition clock. Undefined in the review: everything shows. The digits
 * rise in the cross-fade too (still is false), as they did before the cells were shared.
 */
export function useSweepReveal({ clock, resultsAt, crossFade }: SweepTiming): CellReveal | undefined {
  return useMemo(
    () =>
      clock === undefined
        ? undefined
        : {
            clock,
            resultsAt,
            still: false,
            digitAt: (row, col) => {
              'worklet'
              const t = clock.value
              return digitAlpha(t, row, col, crossFade, shiftOf(t, resultsAt, crossFade))
            },
            ringAt: () => {
              'worklet'
              const t = clock.value
              return ringsAt(t, crossFade, shiftOf(t, resultsAt, crossFade))
            },
          },
    [clock, resultsAt, crossFade],
  )
}
