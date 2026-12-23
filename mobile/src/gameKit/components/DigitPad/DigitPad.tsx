import type { ReactNode } from 'react'
import { Pressable, Text, View, type GestureResponderEvent } from 'react-native'
import { KEY_HEIGHT, KIND_HEIGHT, PAD_ROWS } from '@/gameKit/constants/digitPad.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './DigitPad.styles'

type DigitPadProps = {
  /** The row and the column of the open cell, from 1. */
  place: { row: number; column: number }
  /** The digit that the cell reads now, 0 for empty. A tap on its key confirms the reading. */
  current: number
  /** The second guess of the scan, marked with a dashed ring. 0 is Empty. Null for none. */
  hint?: number | null
  /** 1 to 9, or 0 for Empty. */
  onPick(digit: number, event?: GestureResponderEvent): void
  /** A control under the keys. */
  children?: ReactNode
}

/** The digit pad of a correction panel: the digits 1 to 9 and Empty. */
export function DigitPad({ place, current, hint = null, onPick, children }: DigitPadProps) {
  // The pad replaces the panel content, so each key says which cell it changes.
  const intl = useIntl()
  const accessibilityHint = intl.formatMessage({ id: 'scan.pad.hint' }, place)
  return (
    <View testID="correction-pad" style={styles.pad}>
      {PAD_ROWS.map((digits, row) => (
        <View key={digits[0]} testID={`correction-pad-row-${row}`} style={styles.row}>
          {digits.map((digit) => {
            const on = digit === current
            return (
              <Pressable
                key={digit}
                testID={digit === 0 ? 'correction-clear' : `correction-key-${digit}`}
                accessibilityRole="button"
                accessibilityLabel={
                  digit === 0
                    ? intl.formatMessage({ id: 'scan.pad.emptyLabel' })
                    : intl.formatMessage({ id: 'scan.pad.set' }, { digit })
                }
                accessibilityHint={accessibilityHint}
                accessibilityState={{ selected: on }}
                onPress={(event) => onPick(digit, event)}
                style={({ pressed }) => [
                  styles.key,
                  { height: KEY_HEIGHT },
                  on && styles.keyCurrent,
                  pressed && pressedStyles.pressed,
                ]}
              >
                {digit === 0 ? (
                  <Text numberOfLines={1} style={[styles.emptyText, on && styles.textCurrent]}>
                    {intl.formatMessage({ id: 'scan.pad.empty' })}
                  </Text>
                ) : (
                  <Text allowFontScaling={false} style={[styles.keyText, on && styles.textCurrent]}>
                    {digit}
                  </Text>
                )}
                {hint === digit && <View testID="correction-hint" pointerEvents="none" style={styles.hint} />}
              </Pressable>
            )
          })}
        </View>
      ))}
      {children !== undefined && <View style={[styles.footer, { height: KIND_HEIGHT }]}>{children}</View>}
    </View>
  )
}
