import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import type { TectonicPuzzle } from '@sudoku/core'
import { useTectonicStart } from '@/tectonic/hooks/useTectonicStart'
import { checkTectonicPlay, type TectonicPlayBlock } from '@/tectonic/utils/play.utils'

type OnDone = (result: { puzzle: TectonicPuzzle; entries: number[] }) => Promise<TectonicPlayBlock | null>

// The busy state needs one frame before the solver and the grader block the JS thread on a large board.
const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/**
 * The play gate of the correction screen: it checks the corrected scan and starts the game. It resolves to the reason when the
 * puzzle cannot start, and to null when the game started.
 */
export function useScanPlay(): OnDone {
  const router = useRouter()
  const start = useTectonicStart()
  return useCallback<OnDone>(
    async ({ puzzle, entries }) => {
      await nextFrame()
      const check = checkTectonicPlay(puzzle, entries)
      if (!check.ok) return check.block
      // Replace, not push: Back on the game goes home. A cancelled replace keeps the scan to correct.
      await start.playScan(check.start, () => router.replace('/tectonic'))
      return null
    },
    [start, router],
  )
}
