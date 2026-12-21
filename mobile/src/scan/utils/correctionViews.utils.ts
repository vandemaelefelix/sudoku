import type { CellView } from '@/gameKit/utils/cellView.utils'
import type { CellLook } from '@/scan/utils/correction.utils'

/** The dev overlay of a cell: the kind tag (P, H, N or nothing) and the confidence in %, or "fix" for an edited cell. */
export type CellConfidence = { tag: string; value: string; low: boolean }

type CorrectionState = {
  looks: readonly CellLook[]
  /** The cell that is open in the panel, or null. */
  open: number | null
  conflicts: ReadonlySet<number>
  /** The solution digit of each wrong entry. */
  hints: Readonly<Record<number, number>>
  /** The digit of the solution for each cell, or null while it is not shown. */
  solution: readonly number[] | null
  confidences: readonly (CellConfidence | null)[] | null
}

/**
 * The cells of the correction screen as the shared board cell shows them. tint -1: the screen draws the fill of the cells in a
 * layer of its own, so the tile of the open cell shows through. The open cell draws no conflict fill: the tile or the warning
 * surface lies under its digit.
 */
export function correctionViews({ looks, open, conflicts, hints, solution, confidences }: CorrectionState): CellView[] {
  return looks.map((look, cell): CellView => {
    const selected = open === cell
    const conflict = conflicts.has(cell)
    const badge = confidences?.[cell]
    return {
      digit: Number(look.digit),
      digitStyle: look.style === 'entry' ? 'entry' : 'given',
      notes: '',
      fill: conflict && !selected ? 'conflict' : 'plain',
      selected,
      shade: 'none',
      hintFill: 'none',
      tint: -1,
      badDigit: conflict,
      warnFill: selected && look.uncertain,
      check: look.uncertain ? (selected ? 'open' : 'unsure') : 'none',
      cornerNote: String(hints[cell] ?? ''),
      solutionDigit: solution === null || look.digit !== '' ? 0 : (solution[cell] ?? 0),
      ...(badge ? { badgeTag: badge.tag, badgeValue: badge.value, badgeLow: badge.low } : {}),
    }
  })
}
