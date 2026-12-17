import { MistakeDots as SharedMistakeDots } from '@/gameKit/components/MistakeDots'
import { useGameState } from '@/sudoku/hooks/useGameState'

/** One dot fills for each mistake. */
export function MistakeDots() {
  const { mistakes } = useGameState().board
  return <SharedMistakeDots mistakes={mistakes} />
}
