import { Pressable, Text } from 'react-native'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { useGameActions, useGameState } from '@/tectonic/hooks/useTectonicGame'
import { styles } from './PauseLayer.styles'

/** Covers the grid while the game is paused (TF-13). A tap resumes the game. accessibilityViewIsModal makes the screen reader skip the grid. */
export function PauseLayer() {
  const intl = useIntl()
  const { paused } = useGameState()
  const { resume } = useGameActions()
  const { play } = useHaptics()
  if (!paused) return null
  return (
    <Pressable
      testID="tectonic-pause-layer"
      style={styles.layer}
      accessibilityRole="button"
      accessibilityLabel={intl.formatMessage({ id: 'game.pause.label' })}
      accessibilityViewIsModal
      onPress={() => {
        play('soft')
        resume()
      }}
    >
      <Text style={styles.title}>{intl.formatMessage({ id: 'game.pause.title' })}</Text>
      <Text style={styles.hint}>{intl.formatMessage({ id: 'game.pause.hint' })}</Text>
    </Pressable>
  )
}
