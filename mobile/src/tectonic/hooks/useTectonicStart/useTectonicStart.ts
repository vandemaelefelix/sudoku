import { useMemo } from 'react'
import { useGameStorage } from '@/storage/hooks/useGameStorage'
import { useOwner } from '@/storage/hooks/useOwner'
import { createTectonicStart, type TectonicStart } from '@/tectonic/utils/puzzleStart.utils'

/** The Tectonic start of this screen. The home and the play screen use it and keep only their navigation. */
export function useTectonicStart(): TectonicStart {
  const { puzzles } = useGameStorage()
  const owner = useOwner()
  return useMemo(() => createTectonicStart({ puzzles, owner }), [puzzles, owner])
}
