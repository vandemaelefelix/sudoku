import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Pressable, Text, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { formatClock } from '@sudoku/core'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { useGameState, useGameTime } from '@/tectonic/hooks/useTectonicGame'
import { finishResult, type FinishInfo } from '@/tectonic/utils/finish.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './FinishCard.styles'

type FinishCardProps = {
  info: FinishInfo
  /** A promise, so the caller can wait for the new game before the card goes. */
  onNewPuzzle(): void | Promise<void>
  onHome(): void
}

/** Shows when the game is won (TF-18). Renders nothing in another state. */
export function FinishCard(props: FinishCardProps) {
  const { board } = useGameState()
  if (board.status !== 'won') return null
  return <Card {...props} />
}

function Card({ info, onNewPuzzle, onHome }: FinishCardProps) {
  const intl = useIntl()
  const { board } = useGameState()
  const playedMs = useGameTime()
  const { newBest, bestMs } = finishResult(board, playedMs, info)
  const title = useRef<Text>(null)
  const { play } = useHaptics()
  // The scrim hides the grid, but VoiceOver focus stays on the key that won the game.
  // A new best lands with a thud: the solve already played its success haptic.
  // The card lands once: the result of a won game does not change.
  const landed = useRef(false)
  useEffect(() => {
    if (landed.current) return
    landed.current = true
    if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus')
    if (newBest) play('thud')
  }, [newBest, play])
  return (
    <Animated.View testID="tectonic-finish" entering={FadeIn} style={styles.scrim} accessibilityViewIsModal>
      <View style={styles.card}>
        <View style={styles.top}>
          <Text ref={title} testID="tectonic-finish-title" accessibilityRole="header" style={styles.title}>
            {intl.formatMessage(
              { id: 'finish.title' },
              { level: intl.formatMessage({ id: LEVEL_LABELS[info.level] }) },
            )}
          </Text>
          {newBest && (
            <View testID="tectonic-finish-new-best" style={styles.badge}>
              <Text style={styles.badgeText}>{intl.formatMessage({ id: 'finish.newBest' })}</Text>
            </View>
          )}
        </View>
        <Text testID="tectonic-finish-time" style={styles.time}>
          {formatClock(playedMs)}
        </Text>
        <Text testID="tectonic-finish-size" style={styles.detail}>
          {intl.formatMessage({ id: 'tectonic.finish.size' }, { rows: board.layout.rows, cols: board.layout.cols })}
        </Text>
        {bestMs !== null && (
          <Text testID="tectonic-finish-best" style={styles.detail}>
            {intl.formatMessage({ id: 'finish.best' }, { best: formatClock(bestMs) })}
          </Text>
        )}
        {info.streak !== null && (
          <Text testID="tectonic-finish-streak" style={styles.detail}>
            {intl.formatMessage({ id: 'tectonic.finish.streak' }, { count: info.streak })}
          </Text>
        )}
        <Pressable
          testID="tectonic-finish-new-puzzle"
          accessibilityRole="button"
          onPress={onNewPuzzle}
          style={({ pressed }) => [styles.newPuzzle, pressed && pressedStyles.pressed]}
        >
          <Text style={styles.newPuzzleText}>{intl.formatMessage({ id: 'game.newPuzzle' })}</Text>
        </Pressable>
        <Pressable
          testID="tectonic-finish-home"
          accessibilityRole="button"
          onPress={onHome}
          style={({ pressed }) => [styles.home, pressed && pressedStyles.pressed]}
        >
          <Text style={styles.homeText}>{intl.formatMessage({ id: 'common.backHome' })}</Text>
        </Pressable>
      </View>
    </Animated.View>
  )
}
