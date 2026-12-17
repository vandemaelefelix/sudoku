import { View } from 'react-native'
import { MAX_MISTAKES } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameState } from '@/tectonic/hooks/useTectonicGame'
import { styles } from './Header.styles'

const DOTS = Array.from({ length: MAX_MISTAKES }, (_, dot) => dot)

/** One dot fills for each mistake (TF-12). */
export function MistakeDots() {
  const intl = useIntl()
  const { mistakes } = useGameState().board
  return (
    <View
      style={styles.dots}
      accessible
      accessibilityLabel={intl.formatMessage({ id: 'game.mistakesOf' }, { count: mistakes, max: MAX_MISTAKES })}
    >
      {DOTS.map((dot) => (
        <View
          key={dot}
          testID={`tectonic-mistake-dot-${dot}`}
          style={[styles.dot, dot < mistakes ? styles.filled : styles.empty]}
        />
      ))}
    </View>
  )
}
