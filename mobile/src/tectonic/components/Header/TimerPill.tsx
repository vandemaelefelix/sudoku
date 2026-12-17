import { Pressable, Text, View } from 'react-native'
import { formatClock } from '@sudoku/core'
import { Icon } from '@/components/Icon'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { useGameActions, useGameState, useGameTime } from '@/tectonic/hooks/useTectonicGame'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './Header.styles'

/** The time played. It is also the pause button, until the game ends (TF-13). */
export function TimerPill() {
  const intl = useIntl()
  const { board, paused } = useGameState()
  const { pause, resume } = useGameActions()
  const { play } = useHaptics()
  const time = formatClock(useGameTime())
  if (board.status !== 'playing') {
    return (
      <View
        testID="tectonic-timer"
        style={styles.area}
        accessible
        accessibilityLabel={intl.formatMessage({ id: 'game.time' }, { time })}
      >
        <Text style={styles.endedTime}>{time}</Text>
      </View>
    )
  }
  return (
    <Pressable
      testID="tectonic-timer"
      style={({ pressed }) => [styles.area, pressed && pressedStyles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={intl.formatMessage({ id: paused ? 'game.timer.resume' : 'game.timer.pause' }, { time })}
      onPress={() => {
        play('soft')
        if (paused) resume()
        else pause()
      }}
    >
      <View style={[styles.pill, paused && styles.paused]}>
        <Text style={[styles.time, paused && styles.pausedTime]}>{time}</Text>
        <Icon name={paused ? 'play' : 'pause'} tone={paused ? 'onAccent' : 'text'} size={16} />
      </View>
    </Pressable>
  )
}
