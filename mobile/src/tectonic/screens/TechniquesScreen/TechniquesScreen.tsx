import { Text } from 'react-native'
import type { TectonicHintTechniqueId } from '@sudoku/core'
import { FramedCard } from '@/components/FramedCard'
import { LinkRow } from '@/components/LinkRow'
import { Screen } from '@/components/Screen'
import { ScreenHeader } from '@/components/ScreenHeader'
import { useIntl } from '@/i18n/hooks/useIntl'
import { tectonicTechniqueIds } from '@/tectonic/utils/techniques.utils'
import { capitalised } from '@/utils/hintText.utils'
import { techniqueDefinition, techniqueName } from '@/tectonic/utils/hintText.utils'
import { styles } from './TechniquesScreen.styles'

const IDS = tectonicTechniqueIds()

type TechniquesScreenProps = { onBack(): void; onOpen(technique: TectonicHintTechniqueId): void }

/** The six techniques of the Tectonic hints, easiest first. Nothing on the screen is tracked or sent (SUD-02). */
export function TechniquesScreen({ onBack, onOpen }: TechniquesScreenProps) {
  const intl = useIntl()
  return (
    <Screen>
      <ScreenHeader title={intl.formatMessage({ id: 'techniques.title' })} onBack={onBack} />
      <Text style={styles.intro}>{intl.formatMessage({ id: 'tectonic.learn.intro' })}</Text>
      <FramedCard testID="tectonic-learn-list">
        {IDS.map((id) => (
          <LinkRow
            key={id}
            label={techniqueName(intl, id)}
            description={capitalised(techniqueDefinition(intl, id))}
            onPress={() => onOpen(id)}
          />
        ))}
      </FramedCard>
    </Screen>
  )
}
