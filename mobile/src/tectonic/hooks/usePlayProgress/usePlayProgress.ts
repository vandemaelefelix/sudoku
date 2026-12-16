import { useEffect, useState } from 'react'
import type { TectonicProgress } from '@/storage'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { devWarn, errorMessage } from '@/utils/log.utils'

/**
 * The Tectonic game in progress from PuzzleRepository. A route param holds no game (ADR-016), and Continue must read
 * the last save. The state starts from peek(), so the grid is there while the route slides in. With no game, or a
 * failed load, it calls home. setProgress shows the game of a new start.
 */
export function usePlayProgress(home: () => void) {
  const { puzzles } = useGameStorage()
  const [progress, setProgress] = useState<TectonicProgress | null>(() => puzzles.peek('tectonic') ?? null)
  useEffect(() => {
    let live = true
    const peeked = puzzles.peek('tectonic')
    if (peeked === null) home()
    if (peeked !== undefined) return undefined
    puzzles
      .current('tectonic')
      .then((current) => {
        if (!live) return
        if (current === null) home()
        else setProgress(current)
      })
      .catch((error: unknown) => {
        devWarn('storage', `The game in progress does not load: ${errorMessage(error)}`)
        home()
      })
    return () => {
      live = false
    }
  }, [puzzles, home])
  return { progress, setProgress }
}
