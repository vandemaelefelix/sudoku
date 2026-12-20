import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated'
import { Icon } from '@/components/Icon'
import { PanelButton } from '@/components/PanelButton'
import { CheckProgress } from '@/gameKit/components/CheckProgress'
import { swapInButtons } from '@/gameKit/utils/swap.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { CorrectionPad } from '@/tectonic/components/CorrectionPad'
import type { Draft } from '@/tectonic/utils/correction.utils'
import { type CheckItem, type CheckState, needsCheck } from '@/tectonic/utils/correctionFlow.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { easeOut } from '@/utils/motion.utils'
import { styles } from './TectonicCheck.styles'

/** Milliseconds the question and the place take to fade in for the next item. Same as the Sudoku check. */
const TEXT_FADE_MS = 180

type TectonicCheckProps = {
  draft: Draft
  checks: CheckState
  /** The items that the scan was unsure of, in reading order. */
  flow: readonly CheckItem[]
  /** The cells of each region, for the highest digit of the pad. */
  regionSize(cell: number): number
  /** True: the pick state (the pad). False: the check state (No and Yes). */
  picking: boolean
  /** Move with motion: the text fades, and the answers follow the panel swap. False with Reduce Motion. */
  animate: boolean
  onClose(): void
  onYes(): void
  onNo(): void
  onDigit(digit: number, given: boolean): void
}

/** The digits of the open cell, with the choice between a printed digit and a digit of the player. A new cell starts it again. */
function Pad({
  cell,
  draft,
  max,
  onDigit,
}: {
  cell: number
  draft: Draft
  max: number
  onDigit(digit: number, given: boolean): void
}) {
  const digit = draft.digits[cell]!
  // A cell with no digit gets a given: a missed printed digit is the common case, as in the Sudoku check.
  const [given, setGiven] = useState(digit === 0 ? true : draft.given[cell]!)
  return (
    <CorrectionPad
      max={max}
      digit={digit}
      given={given}
      onDigit={(next) => onDigit(next, given)}
      onGiven={(next) => {
        setGiven(next)
        if (digit !== 0) onDigit(digit, next)
      }}
    />
  )
}

/**
 * The check state and the pick state of the Tectonic correction panel: one cell or one edge and the question about it. The scan
 * keeps no image of the paper, so the panel shows the question and the place only (SUD-02).
 */
export function TectonicCheck({
  draft,
  checks,
  flow,
  regionSize,
  picking,
  animate,
  onClose,
  onYes,
  onNo,
  onDigit,
}: TectonicCheckProps) {
  const intl = useIntl()
  const item = checks.focus
  if (item === null) return null
  const unsure = needsCheck(draft, checks, item)
  const done = flow.filter((flowItem) => !needsCheck(draft, checks, flowItem)).length
  let question: string
  let place: string
  let yes: string
  if (item.kind === 'cell') {
    const digit = draft.digits[item.index]!
    place = intl.formatMessage(
      { id: 'scan.cell.place' },
      { row: Math.floor(item.index / draft.cols) + 1, column: (item.index % draft.cols) + 1 },
    )
    yes = intl.formatMessage(digit === 0 ? { id: 'scan.check.yesEmpty' } : { id: 'scan.check.yesDigit' }, { digit })
    if (unsure) {
      question = picking
        ? intl.formatMessage({ id: 'scan.question.what' })
        : intl.formatMessage(digit === 0 ? { id: 'scan.question.isEmpty' } : { id: 'scan.question.isDigit' }, { digit })
    } else {
      question = intl.formatMessage(digit === 0 ? { id: 'scan.question.fill' } : { id: 'scan.question.change' }, {
        digit,
      })
    }
  } else {
    const { r, c, down } = draft.edges[item.index]!
    const thick = draft.thick[item.index]!
    place = intl.formatMessage(
      { id: `tectonic.correct.edge.${thick ? 'wall' : 'line'}${down ? 'Below' : 'Right'}` as const },
      { row: r + 1, column: c + 1 },
    )
    question = intl.formatMessage({ id: thick ? 'tectonic.check.isWall' : 'tectonic.check.isLine' })
    yes = intl.formatMessage({ id: 'tectonic.check.yes' })
  }
  const key = `${item.kind}-${item.index}`
  return (
    <View testID="correction-check" style={styles.check}>
      {unsure && (
        <CheckProgress
          label={intl.formatMessage({ id: 'tectonic.check.progress' }, { done, total: flow.length })}
          dots={flow.map((flowItem) => ({
            key: `${flowItem.kind}-${flowItem.index}`,
            done: !needsCheck(draft, checks, flowItem),
            now: flowItem.kind === item.kind && flowItem.index === item.index,
          }))}
        />
      )}
      <View style={styles.head}>
        {/* The key is the item, so the text of the next item fades in. The panel itself stays. */}
        <Animated.View
          key={key}
          {...(animate
            ? { entering: FadeIn.duration(TEXT_FADE_MS).easing(easeOut).reduceMotion(ReduceMotion.Never) }
            : {})}
          style={styles.text}
        >
          <Text testID="correction-question" style={styles.question}>
            {question}
          </Text>
          <Text style={styles.place}>{place}</Text>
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
      {/* The answers keep this view from item to item, so the stagger plays only when the panel changes state. */}
      <Animated.View {...(animate ? { entering: swapInButtons } : {})}>
        {picking && item.kind === 'cell' ? (
          <Pad key={key} cell={item.index} draft={draft} max={regionSize(item.index)} onDigit={onDigit} />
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
              label={yes}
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
