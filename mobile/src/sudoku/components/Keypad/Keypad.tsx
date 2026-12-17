import { useMemo } from 'react'
import { completeDigits } from '@sudoku/core'
import { KeypadShell } from '@/gameKit/components/KeypadShell'
import { useGameActions } from '@/sudoku/hooks/useGameActions'
import { useGameState } from '@/sudoku/hooks/useGameState'
import { KEY_ROWS } from './Keypad.constants'

export function Keypad() {
  const { board, notesMode } = useGameState()
  const { digit: enter } = useGameActions()
  const complete = useMemo(() => completeDigits(board), [board])
  const locked = board.status !== 'playing'
  return <KeypadShell rows={KEY_ROWS} complete={complete} locked={locked} notesMode={notesMode} onPress={enter} />
}
