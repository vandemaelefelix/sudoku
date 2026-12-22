import { Pressable, Text } from 'react-native'
import { createAnimatedComponent, FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { easeOut } from '@/utils/motion.utils'
import { styles } from './PauseLayer.styles'

const AnimatedPressable = createAnimatedComponent(Pressable)

type PauseLayerProps = {
  paused: boolean
  onResume(): void
  testID?: string
}

/**
 * Covers the grid while the game is paused. A tap resumes the game.
 * accessibilityViewIsModal makes VoiceOver skip the sibling grid.
 * The fade stays with Reduce Motion: it moves nothing.
 */
export function PauseLayer({ paused, onResume, testID }: PauseLayerProps) {
  const intl = useIntl()
  const { play } = useHaptics()
  const { theme } = useUnistyles()
  if (!paused) return null
  return (
    <AnimatedPressable
      testID={testID}
      entering={FadeIn.duration(theme.motion.short).easing(easeOut).reduceMotion(ReduceMotion.Never)}
      exiting={FadeOut.duration(theme.motion.short).easing(easeOut).reduceMotion(ReduceMotion.Never)}
      style={styles.layer}
      accessibilityRole="button"
      accessibilityLabel={intl.formatMessage({ id: 'game.pause.label' })}
      accessibilityViewIsModal
      onPress={() => {
        play('soft')
        onResume()
      }}
    >
      <Text style={styles.title}>{intl.formatMessage({ id: 'game.pause.title' })}</Text>
      <Text style={styles.hint}>{intl.formatMessage({ id: 'game.pause.hint' })}</Text>
    </AnimatedPressable>
  )
}
