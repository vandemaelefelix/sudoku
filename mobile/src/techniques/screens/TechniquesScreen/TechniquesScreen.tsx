import type { ReactNode } from 'react'
import { Text } from 'react-native'
import { HINT_TECHNIQUES, type HintTechniqueId, type TechniqueId } from '@sudoku/core'
import { FramedCard } from '@/components/FramedCard'
import { GameSwitch } from '@/components/GameSwitch'
import { LinkRow } from '@/components/LinkRow'
import { Screen } from '@/components/Screen'
import { ScreenHeader } from '@/components/ScreenHeader'
import { techniqueIds } from '@/techniques/utils/techniques.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useShownGame } from '@/preferences/hooks/useShownGame'
import { capitalised, techniqueDefinition, techniqueName } from '@/utils/hintText.utils'
import { styles } from './TechniquesScreen.styles'

const IDS = techniqueIds()

type TechniquesScreenProps = {
  onBack(): void
  onOpen(technique: TechniqueId): void
  /** The Tectonic side of the screen. The route passes it, because this feature does not import Tectonic. */
  tectonicList: ReactNode
}

/** Every technique that a hint of the shown game teaches, easiest first. Nothing on the screen is tracked or sent (SUD-02). */
export function TechniquesScreen({ onBack, onOpen, tectonicList }: TechniquesScreenProps) {
  const intl = useIntl()
  const { game, setGame } = useShownGame()
  return (
    <Screen>
      <ScreenHeader title={intl.formatMessage({ id: 'techniques.title' })} onBack={onBack} />
      <GameSwitch testID="techniques-game" value={game} onChange={setGame} />
      {game === 'tectonic' ? (
        tectonicList
      ) : (
        <>
          <Text style={styles.intro}>{intl.formatMessage({ id: 'techniques.intro' })}</Text>
          <FramedCard>
            {IDS.map((id) => {
              if (HINT_TECHNIQUES[id] === undefined) return null
              // A technique of HINT_TECHNIQUES has its name and definition in the catalogue.
              const hinted = id as HintTechniqueId
              return (
                <LinkRow
                  key={id}
                  label={techniqueName(intl, hinted)}
                  description={capitalised(techniqueDefinition(intl, hinted))}
                  onPress={() => onOpen(id)}
                />
              )
            })}
          </FramedCard>
        </>
      )}
    </Screen>
  )
}
