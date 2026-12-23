import { useState } from 'react'
import type { GameType } from '@sudoku/core'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { useHomeGame } from '@/preferences/hooks/useHomeGame'

/** The game that a screen with its own switch shows. It opens on the home game. A choice here does not change home. */
export function useShownGame(): { game: GameType; setGame(game: GameType): void } {
  const { game: homeGame } = useHomeGame()
  const [picked, setGame] = useState<GameType | null>(null)
  const tectonic = useFeatureFlag('tectonic')
  return { game: tectonic ? (picked ?? homeGame) : 'sudoku', setGame }
}
