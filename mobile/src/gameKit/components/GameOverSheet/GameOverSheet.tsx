import { useCallback, useRef } from 'react'
import { AccessibilityInfo, Text, View } from 'react-native'
import { SheetFrame } from '@/components/BottomSheet'
import { PanelButton } from '@/components/PanelButton'
import { useHold } from '@/gameKit/hooks/useHold'
import { useLeave, type LeaveCallback } from '@/gameKit/hooks/useLeave'
import { useSheetRise } from '@/gameKit/hooks/useSheetRise'
import { useIntl } from '@/i18n/hooks/useIntl'
import { LOST_HOLD_MS } from './GameOverSheet.constants'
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
  // SheetFrame draws the rise, so this needs no offset.
  const { rise } = useSheetRise(focusTitle, 0)
  // The sheet sinks before the new game shows. The game-screen route takes Back to home away.
  const { leaveThen, guard } = useLeave(rise)
  return (
    // No onDismiss: the game is over, so the player must choose.
    <SheetFrame
      rise={rise}
      title={intl.formatMessage({ id: 'game.over.title' })}
      titleRef={title}
      testID={sheetTestID}
      rootTestID={scrimTestID}
      style={styles.layer}
    >
      <Text style={styles.body}>{intl.formatMessage({ id: 'game.over.text' }, { right, total, time })}</Text>
      <View style={styles.actions}>
        <PanelButton
          testID={buttonTestIDPrefix ? `${buttonTestIDPrefix}-retry` : undefined}
          label={intl.formatMessage({ id: 'game.over.retry' })}
          kind="primary"
          onPress={() => leaveThen(onRetry)}
        />
        {onNewPuzzle && (
          <PanelButton
            testID={buttonTestIDPrefix ? `${buttonTestIDPrefix}-new-puzzle` : undefined}
            label={intl.formatMessage({ id: 'game.newPuzzle' })}
            kind="second"
            onPress={() => leaveThen(onNewPuzzle)}
          />
        )}
        <PanelButton
          testID={buttonTestIDPrefix ? `${buttonTestIDPrefix}-home` : undefined}
          label={intl.formatMessage({ id: 'common.backHome' })}
          kind="text"
          onPress={() => guard(onHome)}
        />
      </View>
    </SheetFrame>
  )
}
