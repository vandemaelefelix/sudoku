import { useEffect, useMemo, useState } from 'react'
import { useConfirmReplace } from '@/hooks/useConfirmReplace'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import { createTectonicStart, type TectonicStart } from '@/tectonic/utils/puzzleStart.utils'

function createPresence() {
  let present = true
  return {
    isPresent: () => present,
    set: (value: boolean) => {
      present = value
    },
  }
}

/** The Tectonic start of this screen. The home and the play screen use it and keep only their navigation. */
export function useTectonicStart(): TectonicStart {
  const { puzzles } = useGameStorage()
  const owner = useOwner()
  const confirmReplace = useConfirmReplace()
  const [screen] = useState(createPresence)
  useEffect(() => {
    screen.set(true)
    return () => screen.set(false)
  }, [screen])
  return useMemo(
    () => createTectonicStart({ puzzles, owner, confirmReplace, wanted: screen.isPresent }),
    [puzzles, owner, confirmReplace, screen],
  )
}
