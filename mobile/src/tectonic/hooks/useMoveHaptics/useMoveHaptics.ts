import { useEffect, useRef } from 'react'
import type { TectonicSession } from '@sudoku/core'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import type { HapticName } from '@/utils/haptics.utils'

type Result = Pick<TectonicSession, 'mistakes' | 'status'>

/** The haptic of the move that led from one board to the next, or null. A mistake warns, the last mistake is an error, a solve succeeds. */
export function hapticOf(before: Result, after: Result): HapticName | null {
  if (after.status === 'lost' && before.status !== 'lost') return 'error'
  if (after.mistakes > before.mistakes) return 'warning'
  if (after.status === 'won' && before.status !== 'won') return 'success'
  return null
}

/** One haptic for a mistake or a win, when the haptics setting is on. A game that opens in its end state plays nothing. */
export function useMoveHaptics(board: Result): void {
  const { play } = useHaptics()
  const before = useRef<Result>(board)
  useEffect(() => {
    const haptic = hapticOf(before.current, board)
    before.current = board
    if (haptic !== null) play(haptic)
  }, [board, play])
}
