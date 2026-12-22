import { Pressable, Text, View } from 'react-native'
import { TECTONIC_MAX_REGION_SIZE } from '@sudoku/core'
import { SegmentedControl } from '@/components/SegmentedControl'
import { useIntl } from '@/i18n/hooks/useIntl'
import { PAD_KEYS_PER_ROW } from '@/tectonic/constants/correction.constants'
import { styles } from './CorrectionPad.styles'

type CorrectionPadProps = {
  digit: number
  given: boolean
  onDigit(digit: number): void
  onGiven(given: boolean): void
}

const DIGITS = Array.from({ length: TECTONIC_MAX_REGION_SIZE }, (_x, n) => n + 1)
// Empty is the last key. Every row holds the same number of keys, so the keys have one width.
const KEYS: readonly number[] = [...DIGITS, 0]
const ROWS = Array.from({ length: Math.ceil(KEYS.length / PAD_KEYS_PER_ROW) }, (_x, row) =>
  KEYS.slice(row * PAD_KEYS_PER_ROW, (row + 1) * PAD_KEYS_PER_ROW),
)

/**
 * The digits 1 to the largest region size, Empty, and the choice between a printed digit (given) and a digit of the player (mine).
 * The pad does not follow the region of the open cell: the player can type a digit before the walls are right, and the draft
 * reports a digit that does not fit. The keys share the row width.
 */
export function CorrectionPad({ digit, given, onDigit, onGiven }: CorrectionPadProps) {
  const intl = useIntl()
  return (
    <View testID="tectonic-correct-pad" style={styles.pad}>
      {ROWS.map((keys) => (
        <View key={keys[0]} testID="tectonic-correct-pad-row" style={styles.row}>
          {keys.map((key) => (
            <Pressable
              key={key}
              testID={key === 0 ? 'tectonic-correct-clear' : `tectonic-correct-key-${key}`}
              accessibilityRole="button"
              accessibilityLabel={
                key === 0
                  ? intl.formatMessage({ id: 'tectonic.correct.emptyLabel' })
                  : intl.formatMessage({ id: 'game.key.enter' }, { digit: key })
              }
              accessibilityState={{ selected: digit === key }}
              onPress={() => onDigit(key)}
              style={[styles.key, digit === key && key !== 0 && styles.current]}
            >
              {key === 0 ? (
                <Text numberOfLines={1} style={styles.empty}>
                  {intl.formatMessage({ id: 'tectonic.correct.empty' })}
                </Text>
              ) : (
                <Text allowFontScaling={false} style={[styles.digit, digit === key && styles.currentDigit]}>
                  {key}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      ))}
      <SegmentedControl
        testID="tectonic-correct-kind"
        options={[
          { value: 'given', label: intl.formatMessage({ id: 'tectonic.correct.given' }) },
          { value: 'mine', label: intl.formatMessage({ id: 'tectonic.correct.mine' }) },
        ]}
        value={given ? 'given' : 'mine'}
        onChange={(value) => onGiven(value === 'given')}
      />
    </View>
  )
}
