import { View } from 'react-native'
import Animated, { LayoutAnimationConfig, ZoomIn } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { MAX_MISTAKES } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'
import { easeOut } from '@/utils/motion.utils'
import { styles } from './MistakeDots.styles'

const DOTS = Array.from({ length: MAX_MISTAKES }, (_, dot) => dot)

export type MistakeDotsProps = {
  mistakes: number
  testIDPrefix?: string
}

/**
 * One dot fills for each mistake. The fill grows from the centre, so the eye finds the header.
 * skipEntering: the dots of a resumed game are filled at once.
 */
export function MistakeDots({ mistakes, testIDPrefix = 'mistake-dot' }: MistakeDotsProps) {
  const intl = useIntl()
  const { theme } = useUnistyles()
  return (
    <View
      style={styles.dots}
      accessible
      accessibilityLabel={intl.formatMessage({ id: 'game.mistakesOf' }, { count: mistakes, max: MAX_MISTAKES })}
    >
      <LayoutAnimationConfig skipEntering>
        {DOTS.map((dot) => (
          <View
            key={dot}
            testID={`${testIDPrefix}-${dot}`}
            style={[styles.dot, dot < mistakes ? styles.filled : styles.empty]}
          >
            {dot < mistakes && (
              <Animated.View
                testID={`${testIDPrefix}-${dot}-fill`}
                entering={ZoomIn.duration(theme.motion.medium).easing(easeOut)}
                style={styles.fill}
              />
            )}
          </View>
        ))}
      </LayoutAnimationConfig>
    </View>
  )
}
