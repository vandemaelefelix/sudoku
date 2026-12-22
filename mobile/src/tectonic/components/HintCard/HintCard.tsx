import type { TectonicHintTechniqueId } from '@sudoku/core'
import { HintCard as SharedHintCard } from '@/gameKit/components/HintCard'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameActions } from '@/tectonic/hooks/useTectonicGame'
import { hintCardView } from '@/tectonic/utils/hint.utils'
import type { OpenHint } from '@/tectonic/utils/hintSession.utils'

type HintCardProps = {
  hint: OpenHint
  /** Opens the page of the technique. Without it, the card has no "Learn more". */
  onLearn?: ((technique: TectonicHintTechniqueId) => void) | undefined
}

export function HintCard({ hint, onLearn }: HintCardProps) {
  const { hintCard } = useGameActions()
  const intl = useIntl()
  return (
    <SharedHintCard
      view={hintCardView(intl, hint)}
      onAction={hintCard}
      onLearn={onLearn}
      testIdPrefix="tectonic-hint"
    />
  )
}
