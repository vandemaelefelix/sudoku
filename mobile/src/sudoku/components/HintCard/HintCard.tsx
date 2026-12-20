import type { TechniqueId } from '@sudoku/core'
import { HintCard as SharedHintCard } from '@/gameKit/components/HintCard'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameActions } from '@/sudoku/hooks/useGameActions'
import { hintCardView } from '@/sudoku/utils/hint.utils'
import type { OpenHint } from '@/sudoku/utils/hintSession.utils'

type HintCardProps = {
  hint: OpenHint
  /** Opens the page of the technique. Without it, the card has no "Learn more". */
  onLearn?: ((technique: TechniqueId) => void) | undefined
}

export function HintCard({ hint, onLearn }: HintCardProps) {
  const { hintCard } = useGameActions()
  const intl = useIntl()
  return <SharedHintCard view={hintCardView(intl, hint)} onAction={hintCard} onLearn={onLearn} />
}
