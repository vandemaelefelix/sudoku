import { useMemo } from 'react'
import { Text, View } from 'react-native'
import type { TectonicHintTechniqueId } from '@sudoku/core'
import { Screen } from '@/components/Screen'
import { ScreenHeader } from '@/components/ScreenHeader'
import { SectionHeading } from '@/components/SectionHeading'
import { useIntl } from '@/i18n/hooks/useIntl'
import { TechniqueExample } from '@/tectonic/components/TechniqueExample'
import { techniqueDefinition, techniqueName } from '@/tectonic/utils/hintText.utils'
import { exampleSpeech, levelLine, techniqueExample } from '@/tectonic/utils/techniques.utils'
import { capitalised } from '@/utils/hintText.utils'
import { styles } from './TechniqueScreen.styles'

type TechniqueScreenProps = {
  /** Null: the route named no technique of Tectonic. */
  technique: TectonicHintTechniqueId | null
  onBack(): void
}

/** The page of one technique: what it is, when it shows up, and one small grid where it applies. */
export function TechniqueScreen({ technique, onBack }: TechniqueScreenProps) {
  const intl = useIntl()
  const example = useMemo(() => (technique === null ? null : techniqueExample(technique)), [technique])
  return (
    <Screen>
      <ScreenHeader
        title={technique === null ? intl.formatMessage({ id: 'techniques.notFound' }) : techniqueName(intl, technique)}
        onBack={onBack}
      />
      {technique === null || example === null ? (
        <Text style={styles.body}>{intl.formatMessage({ id: 'techniques.notInApp' })}</Text>
      ) : (
        <View testID="tectonic-learn-page" style={styles.page}>
          <Text testID="tectonic-learn-definition" style={styles.definition}>
            {capitalised(techniqueDefinition(intl, technique))}
          </Text>
          <Text style={styles.level}>{levelLine(intl, technique)}</Text>
          <SectionHeading title={intl.formatMessage({ id: 'techniques.example' })}>
            <TechniqueExample example={example} />
            {/* VoiceOver reads this text as the label of the grid. */}
            <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.caption}>
              {exampleSpeech(intl, example)}
            </Text>
          </SectionHeading>
        </View>
      )}
    </Screen>
  )
}
