import type { SkImage } from '@shopify/react-native-skia'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated'
import type { Digit } from '@sudoku/core'
import { Icon } from '@/components/Icon'
import { CheckProgress } from '@/gameKit/components/CheckProgress'
import { CellCrop } from '@/scan/components/CellCrop'
import { CorrectionPad } from '@/scan/components/CorrectionPad'
import { PanelButton } from '@/components/PanelButton'
import { useIntl } from '@/i18n/hooks/useIntl'
import type { CellLook, CellStyle } from '@/scan/utils/correction.utils'
import { cellPlaceLabel, panelQuestion, yesLabel } from '@/scan/utils/correctionLabels.utils'
import { swapInButtons } from '@/gameKit/utils/swap.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { easeOut } from '@/utils/motion.utils'
import { KIND_LABELS, TEXT_FADE_MS } from './CorrectionCheck.constants'
import { styles } from './CorrectionCheck.styles'

type CorrectionCheckProps = {
  /** The open cell, row-major. */
  cell: number
  look: CellLook
  /** All 81 looks, for the progress dots. */
  looks: readonly CellLook[]
  /** The cells the scanner was unsure of, in reading order. */
  flow: readonly number[]
  /** True: the pick state (the keypad). False: the check state (No and Yes). */
  picking: boolean
  /** The flattened grid, for the crop. */
  image: SkImage | undefined
  /** The second guess of the model for this cell, or null. */
  hint: number | null
  /** Dev builds: the Printed, Handwritten, Notes and Empty labels. */
  labelKinds: boolean
  /**
   * Move with motion: the crop pans, the text and the Yes label fade, and the answers or the keypad follow the panel swap.
   * False with Reduce Motion.
   */
  animate: boolean
  onClose(): void
  onYes(): void
  onNo(): void
  onDigit(digit: Digit): void
  onClear(): void
  onKind(style: CellStyle): void
}

/** The check state and the pick state of the correction panel: one cell, its crop and the question about it. */
export function CorrectionCheck({
  cell,
  look,
  looks,
  flow,
  picking,
  image,
  hint,
  labelKinds,
  animate,
  onClose,
  onYes,
  onNo,
  onDigit,
  onClear,
  onKind,
}: CorrectionCheckProps) {
  const intl = useIntl()
  const done = flow.filter((n) => !looks[n]?.uncertain).length
  return (
    <View testID="correction-check" style={styles.check}>
      {look.uncertain && (
        <CheckProgress
          label={intl.formatMessage({ id: 'scan.check.progress' }, { done, total: flow.length })}
          dots={flow.map((n) => ({ key: n, done: !looks[n]?.uncertain, now: n === cell }))}
        />
      )}
      <View style={styles.head}>
        <CellCrop image={image} cell={cell} animate={animate} />
        {/* The key is the cell, so the text of the next cell fades in. The panel itself stays. */}
        <Animated.View
          key={cell}
          {...(animate
            ? { entering: FadeIn.duration(TEXT_FADE_MS).easing(easeOut).reduceMotion(ReduceMotion.Never) }
            : {})}
          style={styles.text}
        >
          <Text testID="correction-question" style={styles.question}>
            {panelQuestion(intl, look, picking)}
          </Text>
          <Text style={styles.place}>{cellPlaceLabel(intl, cell)}</Text>
        </Animated.View>
        <Pressable
          testID="correction-close"
          accessibilityRole="button"
          accessibilityLabel={intl.formatMessage({ id: 'common.close' })}
          onPress={onClose}
          style={({ pressed }) => [styles.close, pressed && pressedStyles.pressed]}
        >
          <Icon name="close" tone="textMuted" />
        </Pressable>
      </View>
      {labelKinds && (
        <View testID="correction-kinds" accessibilityRole="radiogroup" style={styles.kinds}>
          {KIND_LABELS.map(({ style, label }) => {
            const on = look.style === style
            return (
              <Pressable
                key={style}
                testID={`correction-kind-${style}`}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: on }}
                onPress={() => onKind(style)}
                style={[styles.kind, on && styles.kindOn]}
              >
                <Text style={[styles.kindText, on && styles.kindTextOn]}>{label}</Text>
              </Pressable>
            )
          })}
        </View>
      )}
      {/* The answers keep this view from cell to cell, so the stagger plays only when the panel changes state. */}
      <Animated.View {...(animate ? { entering: swapInButtons } : {})}>
        {picking ? (
          <CorrectionPad
            cell={cell}
            look={look}
            hint={look.uncertain ? hint : null}
            onDigit={onDigit}
            onClear={onClear}
          />
        ) : (
          <View style={styles.answers}>
            <PanelButton
              testID="correction-no"
              label={intl.formatMessage({ id: 'scan.check.no' })}
              kind="second"
              grow
              onPress={onNo}
            />
            <PanelButton
              testID="correction-yes"
              label={yesLabel(intl, look)}
              kind="primary"
              grow
              animateLabel={animate}
              onPress={onYes}
            />
          </View>
        )}
      </Animated.View>
    </View>
  )
}
