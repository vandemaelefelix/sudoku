import { useEffect, useState } from 'react'
import type { GameType, SavedProgress, TectonicProgress } from '@/storage'

type ProgressByGame = { sudoku: SavedProgress; tectonic: TectonicProgress }
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { devWarn, errorMessage } from '@/utils/log.utils'

/**
 * The game in progress from PuzzleRepository. Starts from peek() so the grid renders during route transition,
 * falling back to current(). Calls home() when no game is in progress or loading fails.
 */
export function usePlayProgress<G extends GameType>(gameType: G, home: () => void, onShown?: () => void) {
  const { puzzles } = useGameStorage()
  const [progress, setProgress] = useState<ProgressByGame[G] | null>(
    () => (puzzles.peek(gameType) as ProgressByGame[G] | null | undefined) ?? null,
  )

  useEffect(() => {
    if (progress !== null) onShown?.()
  }, [progress, onShown])

  useEffect(() => {
    let live = true
    const peeked = puzzles.peek(gameType)
    if (peeked === null) home()
    if (peeked !== undefined) return undefined
    puzzles
      .current(gameType)
      .then((current) => {
        if (!live) return
        if (current === null) home()
        else setProgress(current as ProgressByGame[G])
      })
      .catch((error: unknown) => {
        devWarn('storage', `The game in progress does not load: ${errorMessage(error)}`)
        home()
      })
    return () => {
      live = false
    }
  }, [puzzles, gameType, home])

  return { progress, setProgress }
}
