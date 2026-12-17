import { useMemo } from 'react'
import type { Completion } from '@sudoku/core'
import { hapticOf as sharedHapticOf, useMoveHaptics as useSharedMoveHaptics } from '@/gameKit/hooks/useMoveHaptics'
import type { Move } from '@/sudoku/utils/session.utils'
import type { HapticName } from '@/utils/haptics.utils'

function completesAUnitOrNumber({ rows, columns, boxes, digits }: Completion): boolean {
  return rows.length + columns.length + boxes.length + digits.length > 0
}

function toInput(move: Move | null) {
  if (move === null) return null
  return {
    kind: move.kind,
    mistake: move.mistake,
    completedGrid: move.completed.grid,
    completedUnitOrDigit: completesAUnitOrNumber(move.completed),
  }
}

/** The strongest haptic that fits the move, or null. One move gives one haptic, so two taps never blur together. */
export function hapticOf(move: Move | null, lost: boolean): HapticName | null {
  return sharedHapticOf(toInput(move), lost)
}

/** One haptic for each move, as hapticOf picks it. Reduce Motion does not stop it. */
export function useMoveHaptics(move: Move | null, lost: boolean): void {
  const input = useMemo(() => toInput(move), [move])
  useSharedMoveHaptics(input, lost)
}
