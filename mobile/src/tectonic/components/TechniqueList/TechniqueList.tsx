import { Text } from 'react-native'
import type { TectonicHintTechniqueId } from '@sudoku/core'
import { FramedCard } from '@/components/FramedCard'
import { LinkRow } from '@/components/LinkRow'
import { useIntl } from '@/i18n/hooks/useIntl'
import { tectonicTechniqueIds } from '@/tectonic/utils/techniques.utils'
import { capitalised } from '@/utils/hintText.utils'
import { techniqueDefinition, techniqueName } from '@/tectonic/utils/hintText.utils'
import { styles } from './TechniqueList.styles'

const IDS = tectonicTechniqueIds()

type TechniqueListProps = { onOpen(technique: TectonicHintTechniqueId): void }

/** The six techniques of the Tectonic hints, easiest first. Nothing in the list is tracked or sent (SUD-02). */
export function TechniqueList({ onOpen }: TechniqueListProps) {
  const intl = useIntl()
  return (
    <>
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
    </>
  )
}
