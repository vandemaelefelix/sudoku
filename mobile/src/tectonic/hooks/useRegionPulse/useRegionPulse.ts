import { useEffect, useRef, useState } from 'react'
import type { TectonicGame } from '@sudoku/core'
import { useSystemReduceMotion } from '@/hooks/useSystemReduceMotion'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { newlyCompleteRegions } from '@/tectonic/utils/region.utils'

/** id: counts the pulses, so a cell that pulses twice in a row restarts its animation. cells: the cells of the completed regions. */
export type RegionPulse = { id: number; cells: ReadonlySet<number> }

/**
 * The pulse of the regions that the last change completed (TF-17). A change that opens a region again, or a game that
 * mounts with complete regions, pulses nothing. Reduce Motion keeps the pulse still but not the haptic, as in Sudoku.
 */
export function useRegionPulse(board: TectonicGame): RegionPulse | null {
  const [pulse, setPulse] = useState<RegionPulse | null>(null)
  const reduceMotion = useSystemReduceMotion()
  const { play } = useHaptics()
  const previous = useRef(board)
  const count = useRef(0)
  useEffect(() => {
    const regions = newlyCompleteRegions(previous.current, board)
    previous.current = board
    if (regions.length === 0) return
    play('thud')
    if (reduceMotion.current) return
    count.current += 1
    setPulse({ id: count.current, cells: new Set(regions.flatMap((region) => board.layout.regions[region]!)) })
  }, [board, play, reduceMotion])
  return pulse
}
