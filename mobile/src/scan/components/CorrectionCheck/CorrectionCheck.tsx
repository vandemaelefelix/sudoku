import type { SkImage } from '@shopify/react-native-skia'
import { Pressable, Text, View } from 'react-native'
import type { Digit } from '@sudoku/core'
import { CheckCard } from '@/gameKit/components/CheckCard'
import { DigitPad } from '@/gameKit/components/DigitPad'
import { PAD_HEIGHT } from '@/gameKit/constants/digitPad.constants'
import { useTapGuard } from '@/gameKit/hooks/useTapGuard'
import { useIntl } from '@/i18n/hooks/useIntl'
import { CellCrop } from '@/scan/components/CellCrop'
import { type CellLook, type CellStyle, hasDigit } from '@/scan/utils/correction.utils'
import { cellPlaceLabel, panelQuestion } from '@/scan/utils/correctionLabels.utils'
import { pressedStyles } from '@/theme/pressed.styles'
import { cellPlace } from '@/utils/grid.utils'
import { KIND_LABELS } from './CorrectionCheck.constants'
import { styles } from './CorrectionCheck.styles'

type CorrectionCheckProps = {
  /** The open cell, row-major. */
  cell: number
  look: CellLook
  /** All 81 looks, for the progress dots. */
  looks: readonly CellLook[]
  /** The cells the scanner was unsure of, in reading order. */
  flow: readonly number[]
  /** The flattened grid, for the crop. */
  image: SkImage | undefined
  /** The second guess of the model for this cell, or null. */
  hint: number | null
  /** Dev builds: the Printed, Handwritten, Notes and Empty labels. */
  labelKinds: boolean
  /** Move with motion: the crop pans and the text fades. False with Reduce Motion. */
  animate: boolean
  onClose(): void
  onDigit(digit: Digit): void
  onClear(): void
  onKind(style: CellStyle): void
}

/** The check of one cell of the Sudoku scan: its crop, the question and the digit pad with the read highlighted. */
export function CorrectionCheck({
  cell,
  look,
  looks,
  flow,
  image,
  hint,
  labelKinds,
  animate,
  onClose,
  onDigit,
  onClear,
  onKind,
}: CorrectionCheckProps) {
  const intl = useIntl()
  const fresh = useTapGuard()
  const done = flow.filter((n) => !looks[n]?.uncertain).length
  return (
    <CheckCard
      testID="correction-check"
      progress={
        look.uncertain
          ? {
              label: intl.formatMessage({ id: 'scan.check.progress' }, { done, total: flow.length }),
              dots: flow.map((n) => ({ key: n, done: !looks[n]?.uncertain, now: n === cell })),
            }
          : null
      }
      crop={<CellCrop image={image} cell={cell} animate={animate} />}
      textKey={cell}
      question={panelQuestion(intl, look)}
      place={cellPlaceLabel(intl, cell)}
      bodyHeight={PAD_HEIGHT}
      animate={animate}
      onClose={onClose}
      extra={
        labelKinds && (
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
                  style={({ pressed }) => [styles.kind, on && styles.kindOn, pressed && pressedStyles.pressed]}
                >
                  <Text style={[styles.kindText, on && styles.kindTextOn]}>{label}</Text>
                </Pressable>
              )
            })}
          </View>
        )
      }
    >
      <DigitPad
        place={cellPlace(cell)}
        current={hasDigit(look) ? Number(look.digit) : 0}
        hint={look.uncertain ? hint : null}
        onPick={(digit, event) => {
          if (!fresh(String(cell), event)) return
          if (digit === 0) onClear()
          else onDigit(digit as Digit)
        }}
      />
    </CheckCard>
  )
}
