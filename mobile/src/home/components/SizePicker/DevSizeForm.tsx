import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { withUnistyles } from 'react-native-unistyles'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { DEV_COLS_LABEL, DEV_NAME, DEV_ROWS_LABEL, DEV_SIDE_MAX, DEV_SIDE_MIN } from './SizePicker.constants'
import { styles } from './SizePicker.styles'

const ThemedInput = withUnistyles(TextInput, (theme) => ({ placeholderTextColor: theme.colors.textMuted }))

type DevSizeFormProps = {
  onPick(size: { rows: number; cols: number }): void
  busy: boolean
}

function parseSide(text: string): number | null {
  const side = /^\d+$/.test(text) ? Number(text) : NaN
  return side >= DEV_SIDE_MIN && side <= DEV_SIDE_MAX ? side : null
}

/** A development build starts a Tectonic game of any typed size, to test the limits of the grid. */
export function DevSizeForm({ onPick, busy }: DevSizeFormProps) {
  const intl = useIntl()
  const [rowsText, setRowsText] = useState('')
  const [colsText, setColsText] = useState('')
  const rows = parseSide(rowsText)
  const cols = parseSide(colsText)
  const size = rows === null || cols === null ? null : { rows, cols }
  const disabled = busy || size === null
  return (
    <View style={styles.devForm}>
      <ThemedInput
        testID="tectonic-size-dev-rows"
        accessibilityLabel={DEV_ROWS_LABEL}
        placeholder={DEV_ROWS_LABEL}
        keyboardType="number-pad"
        maxLength={2}
        editable={!busy}
        value={rowsText}
        onChangeText={setRowsText}
        style={styles.devInput}
      />
      <ThemedInput
        testID="tectonic-size-dev-cols"
        accessibilityLabel={DEV_COLS_LABEL}
        placeholder={DEV_COLS_LABEL}
        keyboardType="number-pad"
        maxLength={2}
        editable={!busy}
        value={colsText}
        onChangeText={setColsText}
        style={styles.devInput}
      />
      <Pressable
        testID="tectonic-size-dev-custom"
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => size !== null && onPick(size)}
        style={({ pressed }) => [
          styles.button,
          styles.devStart,
          disabled && styles.devDisabled,
          pressed && pressedStyles.pressed,
        ]}
      >
        <Text style={styles.label}>
          {intl.formatMessage(
            { id: 'tectonic.size.option' },
            { name: DEV_NAME, rows: size?.rows ?? '?', cols: size?.cols ?? '?' },
          )}
        </Text>
      </Pressable>
    </View>
  )
}
