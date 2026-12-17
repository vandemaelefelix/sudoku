import { useEffect, useMemo, useRef } from 'react'
import { createSaveQueue, type SaveQueue } from '@/gameKit/utils/saveQueue.utils'
import type { SavedProgress, TectonicProgress } from '@/storage'

type AnyGame = SavedProgress['game'] | TectonicProgress['game']
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import { devWarn, errorMessage } from '@/utils/log.utils'

/**
 * The save queue of the game with this id, or null while there is no game.
 * PuzzleRepository.save also moves a won or lost game to the history (ADR-012).
 */
export function useSaveQueue<T extends AnyGame>(
  id: string | undefined,
  onSaved?: (game: T, ms: number) => void,
): SaveQueue<T> | null {
  const { puzzles } = useGameStorage()
  const owner = useOwner()
  // Each write reads the owner at the time of the write, so a new owner needs no second queue (ADR-028).
  const ownerRef = useRef(owner)
  useEffect(() => {
    ownerRef.current = owner
  }, [owner])

  return useMemo(
    () =>
      id === undefined
        ? null
        : createSaveQueue<T>(
            // oxlint-disable-next-line react/refs -- the queue reads the ref when it writes, not during render
            (game) => puzzles.save(id, game, ownerRef.current),
            {
              ...(onSaved ? { saved: onSaved } : {}),
              failed: (error) => devWarn('storage', `The game does not save: ${errorMessage(error)}`),
            },
          ),
    [puzzles, id, onSaved],
  )
}
