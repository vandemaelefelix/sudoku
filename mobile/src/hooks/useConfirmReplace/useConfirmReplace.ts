import { createContext, use } from 'react'
import type { GameType } from '@sudoku/core'

type ConfirmReplace = (game: GameType) => Promise<boolean>

/** ConfirmReplaceProvider gives the question. Without it, only a call fails, so a screen that never asks needs none. */
export const ConfirmReplaceContext = createContext<ConfirmReplace>(() =>
  Promise.reject(new Error('ConfirmReplaceProvider is missing')),
)

/** The question before a new game ends the game in progress. It names the game type. The promise gives true for New game. */
export function useConfirmReplace(): ConfirmReplace {
  return use(ConfirmReplaceContext)
}
