import { Pressable, Text, View } from 'react-native'
import { SegmentedControl } from '@/components/SegmentedControl'
import { useIntl } from '@/i18n/hooks/useIntl'
import { PAD_KEYS_PER_ROW } from '@/tectonic/constants/correction.constants'
import { styles } from './CorrectionPad.styles'

type CorrectionPadProps = {
  /** The highest digit the open cell takes: the size of its region, at most 9. */
  max: number
  digit: number
  given: boolean
  onDigit(digit: number): void
  onGiven(given: boolean): void
}

/** The digits of the open cell, Empty, and the choice between a printed digit (given) and a digit of the player (mine). */
export function CorrectionPad({ max, digit, given, onDigit, onGiven }: CorrectionPadProps) {
  const intl = useIntl()
  const digits = Array.from({ length: Math.min(max, 9) }, (_x, n) => n + 1)
  const rows = Array.from({ length: Math.ceil(digits.length / PAD_KEYS_PER_ROW) }, (_x, row) =>
    digits.slice(row * PAD_KEYS_PER_ROW, (row + 1) * PAD_KEYS_PER_ROW),
  )
  return (
    <View testID="tectonic-correct-pad" style={styles.pad}>
      {rows.map((keys, row) => (
        <View key={keys[0]} style={styles.row}>
          {keys.map((key) => (
            <Pressable
              key={key}
              testID={`tectonic-correct-key-${key}`}
              accessibilityRole="button"
              accessibilityLabel={intl.formatMessage({ id: 'game.key.enter' }, { digit: key })}
              accessibilityState={{ selected: digit === key }}
              onPress={() => onDigit(key)}
              style={[styles.key, digit === key && styles.current]}
            >
              <Text allowFontScaling={false} style={[styles.digit, digit === key && styles.currentDigit]}>
                {key}
              </Text>
            </Pressable>
          ))}
          {row === rows.length - 1 && (
            <Pressable
              testID="tectonic-correct-clear"
              accessibilityRole="button"
              accessibilityLabel={intl.formatMessage({ id: 'tectonic.correct.emptyLabel' })}
              accessibilityState={{ selected: digit === 0 }}
              onPress={() => onDigit(0)}
              style={styles.key}
            >
              <Text style={styles.empty}>{intl.formatMessage({ id: 'tectonic.correct.empty' })}</Text>
            </Pressable>
          )}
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
