import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated'
import { Icon } from '@/components/Icon'
import { CheckProgress, type CheckDot } from '@/gameKit/components/CheckProgress'
import { CROP_SIDE } from '@/gameKit/components/PaperCrop'
import { swapInButtons } from '@/gameKit/utils/swap.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { easeOut } from '@/utils/motion.utils'
import { TEXT_FADE_MS } from './CheckCard.constants'
import { styles } from './CheckCard.styles'

type CheckCardProps = {
  testID: string
  /** The dots of the items to check. Null keeps their place empty. */
  progress: { label: string; dots: readonly CheckDot[] } | null
  /** The paper crop beside the question. */
  crop?: ReactNode
  /** A larger paper crop above the answers, for answers that are lower than a digit pad. */
  largeCrop?: ReactNode
  /** The item. A new key fades the text in. */
  textKey: string | number
  question: string
  questionTestID?: string
  place: string
  closeTestID?: string
  /** Between the question and the answers. */
  extra?: ReactNode
  /** Points: the answers take at least this height and sit at its bottom, so the panel keeps its height. */
  bodyHeight: number
  /** False with Reduce Motion. */
  animate: boolean
  onClose(): void
  /** The answers. */
  children: ReactNode
}

/** The content of the checking state of a correction panel: the progress, one item with its question, and the answers. */
export function CheckCard({
  testID,
  progress,
  crop,
  largeCrop,
  textKey,
  question,
  questionTestID = 'correction-question',
  place,
  closeTestID = 'correction-close',
  extra,
  bodyHeight,
  animate,
  onClose,
  children,
}: CheckCardProps) {
  const intl = useIntl()
  return (
    <View testID={testID} style={styles.card}>
      {progress === null ? (
        <View testID="correction-progress-space" style={styles.noProgress} />
      ) : (
        <CheckProgress label={progress.label} dots={progress.dots} />
      )}
      <View style={[styles.head, { minHeight: CROP_SIDE }]}>
        {crop}
        {/* The key is the item, so the text of the next item fades in. The panel itself stays. */}
        <Animated.View
          key={textKey}
          {...(animate
            ? { entering: FadeIn.duration(TEXT_FADE_MS).easing(easeOut).reduceMotion(ReduceMotion.Never) }
            : {})}
          style={styles.text}
        >
          <Text testID={questionTestID} style={styles.question}>
            {question}
          </Text>
          <Text style={styles.place}>{place}</Text>
        </Animated.View>
        <Pressable
          testID={closeTestID}
          accessibilityRole="button"
          accessibilityLabel={intl.formatMessage({ id: 'common.close' })}
          onPress={onClose}
          style={({ pressed }) => [styles.close, pressed && pressedStyles.pressed]}
        >
          <Icon name="close" tone="textMuted" />
        </Pressable>
      </View>
      {extra}
      {/* The answers keep this view from item to item, so the stagger plays only when the panel changes state. */}
      <Animated.View
        testID="correction-answers"
        {...(animate ? { entering: swapInButtons } : {})}
        style={[styles.body, { minHeight: bodyHeight }]}
      >
        {largeCrop !== undefined && <View style={styles.largeCrop}>{largeCrop}</View>}
        {children}
      </Animated.View>
    </View>
  )
}
