import { useEffect, useMemo, useRef } from 'react'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import { createSaveQueue } from '@/tectonic/utils/saveQueue.utils'
import { devWarn, errorMessage } from '@/utils/log.utils'

/**
 * The save queue of the game with this id, or null while there is no game. PuzzleRepository.save also moves a
 * won or lost game to the history (ADR-012).
 */
export function useSaveQueue(id: string | undefined) {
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
        : createSaveQueue(
            // oxlint-disable-next-line react/refs -- the queue reads the ref when it writes, not during render
            (game) => puzzles.save(id, game, ownerRef.current),
            (error) => devWarn('storage', `The game does not save: ${errorMessage(error)}`),
          ),
    [puzzles, id],
  )
}
