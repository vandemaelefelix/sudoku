import { useCallback, useRef } from 'react'
import { AccessibilityInfo, Pressable, Text } from 'react-native'
import Animated from 'react-native-reanimated'
import { useHold } from '@/gameKit/hooks/useHold'
import { useLeave, type LeaveCallback } from '@/gameKit/hooks/useLeave'
import { useSheetRise } from '@/gameKit/hooks/useSheetRise'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { GAME_OVER_RISE_OFFSET, LOST_HOLD_MS } from './GameOverSheet.constants'
import { styles } from './GameOverSheet.styles'

export type GameOverSheetProps = {
  lost: boolean
  right: number
  total: number
  time: string
  onRetry: LeaveCallback
  /** Without it, the sheet has no New puzzle button. */
  onNewPuzzle?: LeaveCallback | undefined
  onHome(): void
  scrimTestID?: string
  sheetTestID?: string
  buttonTestIDPrefix?: string
}

/**
 * Renders nothing until the game is lost and LOST_HOLD_MS has passed. This gate reads no time and no theme, so a tick or
 * a theme switch does not render it.
 */
export function GameOverSheet({ lost, ...rest }: GameOverSheetProps) {
  const shown = useHold(lost, LOST_HOLD_MS)
  if (!shown) return null
  return <Sheet {...rest} />
}

function Sheet({
  right,
  total,
  time,
  onRetry,
  onNewPuzzle,
  onHome,
  scrimTestID = 'game-over',
  sheetTestID = 'game-over-sheet',
  buttonTestIDPrefix,
}: Omit<GameOverSheetProps, 'lost'>) {
  const intl = useIntl()
  const title = useRef<Text>(null)
  // The modal scrim hides the grid, but VoiceOver focus stays on the key that ended the game.
  const focusTitle = useCallback(() => {
    if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus')
  }, [])
  const { rise, fadeStyle, riseStyle } = useSheetRise(focusTitle, GAME_OVER_RISE_OFFSET)
  // The sheet sinks before the new game shows. The game-screen route takes Back to home away.
  const { leaveThen, guard } = useLeave(rise)
  return (
    <Animated.View testID={scrimTestID} style={[styles.scrim, fadeStyle]} accessibilityViewIsModal>
      <Animated.View testID={sheetTestID} style={[styles.sheet, riseStyle]}>
        <Text ref={title} accessibilityRole="header" style={styles.title}>
          {intl.formatMessage({ id: 'game.over.title' })}
        </Text>
        <Text style={styles.body}>{intl.formatMessage({ id: 'game.over.text' }, { right, total, time })}</Text>
        <Pressable
          testID={buttonTestIDPrefix ? `${buttonTestIDPrefix}-retry` : undefined}
          accessibilityRole="button"
          onPress={() => leaveThen(onRetry)}
          style={({ pressed }) => [styles.retry, pressed && pressedStyles.pressed]}
        >
          <Text style={styles.retryText}>{intl.formatMessage({ id: 'game.over.retry' })}</Text>
        </Pressable>
        {onNewPuzzle && (
          <Pressable
            testID={buttonTestIDPrefix ? `${buttonTestIDPrefix}-new-puzzle` : undefined}
            accessibilityRole="button"
            onPress={() => leaveThen(onNewPuzzle)}
            style={({ pressed }) => [styles.newPuzzle, pressed && pressedStyles.pressed]}
          >
            <Text style={styles.newPuzzleText}>{intl.formatMessage({ id: 'game.newPuzzle' })}</Text>
          </Pressable>
        )}
        <Pressable
          testID={buttonTestIDPrefix ? `${buttonTestIDPrefix}-home` : undefined}
          accessibilityRole="button"
          onPress={() => guard(onHome)}
          style={({ pressed }) => [styles.home, pressed && pressedStyles.pressed]}
        >
          <Text style={styles.homeText}>{intl.formatMessage({ id: 'common.backHome' })}</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  )
}
