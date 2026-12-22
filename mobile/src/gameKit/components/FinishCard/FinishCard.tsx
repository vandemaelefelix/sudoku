import { useCallback, useRef, type ReactNode } from 'react'
import { AccessibilityInfo, Pressable, Text, View } from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { GLARE_REST, SHINE_TRAVEL } from '@/gameKit/constants/tilt.constants'
import { useLeave, type LeaveCallback } from '@/gameKit/hooks/useLeave'
import { useSheetRise } from '@/gameKit/hooks/useSheetRise'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { pressedStyles } from '@/theme/pressed.styles'
import { riseIn } from '@/utils/motion.utils'
import type { FinishView } from '@/gameKit/utils/finish.utils'
import { Face } from './Face'
import { FACE_DELAY_MS, FACE_RISE, FACE_STAGGER_MS, FINISH_RISE_OFFSET } from './FinishCard.constants'
import { styles } from './FinishCard.styles'
import { TiltingCard } from './TiltingCard'

export type FinishCardPanelProps = {
  view: FinishView
  grid: ReactNode
  extra?: ReactNode
  onNewPuzzle?: LeaveCallback | undefined
  onHome(): void
  scrimTestID?: string
  cardTestID?: string
  testIdPrefix?: string
}

// A still card shows the glare as at rest.
const STILL_GLARE = { opacity: GLARE_REST }

export function FinishCardPanel({
  view,
  grid,
  extra,
  onNewPuzzle,
  onHome,
  scrimTestID = 'finish',
  cardTestID = 'finish-card',
  testIdPrefix = 'finish',
}: FinishCardPanelProps) {
  const intl = useIntl()
  const { theme } = useUnistyles()
  const reduceMotion = useReducedMotion()
  const card = useRef<View>(null)
  const { play } = useHaptics()
  const newBest = view.newBest
  // The card lands once. A change of Reduce Motion while it shows must not focus it or thud again.
  const hasLanded = useRef(false)
  const landed = useCallback(() => {
    if (hasLanded.current) return
    hasLanded.current = true
    if (card.current) AccessibilityInfo.sendAccessibilityEvent(card.current, 'focus')
    if (newBest) play('thud')
  }, [newBest, play])
  const { rise, fadeStyle, riseStyle } = useSheetRise(landed, FINISH_RISE_OFFSET)
  const { leaveThen, guard } = useLeave(rise)
  const faceRise = reduceMotion ? 0 : FACE_RISE
  const partIn = (part: number) => riseIn(FACE_DELAY_MS + part * FACE_STAGGER_MS, faceRise, theme.motion.medium)
  const actionsIn = riseIn(theme.motion.medium, 0, theme.motion.short)
  const face = (
    <>
      {theme.components.finishCard.frame !== null && <View style={styles.frame} pointerEvents="none" />}
      <Face
        view={view}
        grid={grid}
        extra={extra}
        iconColor={theme.components.finishCard.textMuted}
        testIdPrefix={testIdPrefix}
        partIn={partIn}
      />
    </>
  )
  return (
    <Animated.View testID={scrimTestID} style={[styles.scrim, fadeStyle]} accessibilityViewIsModal>
      <Animated.View style={riseStyle}>
        {reduceMotion ? (
          <View ref={card} testID={cardTestID} style={styles.card} accessible accessibilityLabel={view.label}>
            <View style={[styles.shine, STILL_GLARE]} pointerEvents="none" />
            <View style={[styles.spot, STILL_GLARE]} pointerEvents="none" />
            {face}
          </View>
        ) : (
          <TiltingCard
            cardRef={card}
            label={view.label}
            shineTravel={theme.size.card.width * SHINE_TRAVEL}
            testID={cardTestID}
          >
            {face}
          </TiltingCard>
        )}
      </Animated.View>
      <Animated.View entering={actionsIn} style={styles.actions}>
        {onNewPuzzle && (
          <Pressable
            testID={`${testIdPrefix}-new-puzzle`}
            accessibilityRole="button"
            onPress={() => leaveThen(onNewPuzzle)}
            style={({ pressed }) => [styles.newPuzzle, pressed && pressedStyles.pressed]}
          >
            <Text style={styles.newPuzzleText}>{intl.formatMessage({ id: 'game.newPuzzle' })}</Text>
          </Pressable>
        )}
        <Pressable
          testID={`${testIdPrefix}-home`}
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
