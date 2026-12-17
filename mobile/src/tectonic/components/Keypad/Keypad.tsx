import { useMemo } from 'react'
import type { TectonicLayout } from '@sudoku/core'
import { KeypadShell } from '@/gameKit/components/KeypadShell'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { completeDigits, keyRows } from '@/tectonic/utils/keypad.utils'

/**
 * The keys 1 to the largest region size (TF-11). A key above the size of the selected region is off. A key is also off
 * and faded when every region that can hold its digit has it (TF-16).
 */
export function Keypad({ layout }: { layout: TectonicLayout }) {
  const { board, paused, notesMode } = useGameState()
  const { digit: enter } = useGameActions()
  const rows = useMemo(() => keyRows(layout), [layout])
  const complete = useMemo(() => completeDigits(board), [board])
  const { selected, layout: shape } = board
  const regionSize = selected === null ? Infinity : shape.regions[shape.regionOf[selected]!]!.length
  const locked = board.status !== 'playing' || paused
  return (
    <KeypadShell
      rows={rows}
      complete={complete}
      locked={locked}
      notesMode={notesMode}
      isKeyDisabled={(digit) => digit > regionSize}
      onPress={enter}
      testID="tectonic-keypad"
      rowTestIDPrefix="tectonic-keypad-row"
      keyTestIDPrefix="tectonic-key"
      keyFadeTestID
      completeLabelId="game.key.placed"
    />
  )
}
