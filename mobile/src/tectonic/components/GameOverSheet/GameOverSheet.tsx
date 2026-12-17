import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Pressable, Text } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { formatClock } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useGameState, useGameTime } from '@/tectonic/hooks/useTectonicGame'
import { rightCells } from '@/tectonic/utils/result.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './GameOverSheet.styles'

type GameOverSheetProps = {
  /** A promise, so the caller can wait for the new game before the sheet goes. */
  onRetry(): void | Promise<void>
  onNewPuzzle(): void | Promise<void>
  onHome(): void
}

/** Shows when the mistake limit ends the game (TF-14). Renders nothing in another state. */
export function GameOverSheet(props: GameOverSheetProps) {
  const { board } = useGameState()
  if (board.status !== 'lost') return null
  return <Sheet {...props} />
}

type SheetButtonProps = { testID: string; label: string; onPress(): void; style: object; textStyle: object }

function SheetButton({ testID, label, onPress, style, textStyle }: SheetButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [style, pressed && pressedStyles.pressed]}
    >
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  )
}

function Sheet({ onRetry, onNewPuzzle, onHome }: GameOverSheetProps) {
  const intl = useIntl()
  const { board } = useGameState()
  const time = formatClock(useGameTime())
  const title = useRef<Text>(null)
  // The modal scrim hides the grid, but VoiceOver focus stays on the key that ended the game.
  useEffect(() => {
    if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus')
  }, [])
  return (
    <Animated.View testID="tectonic-gameover" entering={FadeIn} style={styles.scrim} accessibilityViewIsModal>
      <Animated.View style={styles.sheet}>
        <Text ref={title} accessibilityRole="header" style={styles.title}>
          {intl.formatMessage({ id: 'game.over.title' })}
        </Text>
        <Text style={styles.body}>
          {intl.formatMessage(
            { id: 'game.over.text' },
            { right: rightCells(board), total: board.layout.rows * board.layout.cols, time },
          )}
        </Text>
        <SheetButton
          testID="tectonic-gameover-retry"
          label={intl.formatMessage({ id: 'game.over.retry' })}
          onPress={onRetry}
          style={styles.retry}
          textStyle={styles.retryText}
        />
        <SheetButton
          testID="tectonic-gameover-new-puzzle"
          label={intl.formatMessage({ id: 'game.newPuzzle' })}
          onPress={onNewPuzzle}
          style={styles.newPuzzle}
          textStyle={styles.newPuzzleText}
        />
        <SheetButton
          testID="tectonic-gameover-home"
          label={intl.formatMessage({ id: 'common.backHome' })}
          onPress={onHome}
          style={styles.home}
          textStyle={styles.homeText}
        />
      </Animated.View>
    </Animated.View>
  )
}
