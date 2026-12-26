import { Pressable, Text, TextInput, View } from 'react-native'
import { withUnistyles } from 'react-native-unistyles'
import { Icon } from '@/components/Icon'
import { CUSTOM_SIDE_MAX, CUSTOM_SIDE_MIN } from '@/home/constants/customTectonic.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './CustomSheet.styles'

const ThemedInput = withUnistyles(TextInput, (theme) => ({ placeholderTextColor: theme.colors.textMuted }))

type SideStepperProps = {
  side: 'rows' | 'cols'
  value: number
  /** The typed text while the player types the size, else null. */
  text: string | null
  onStep(value: number): void
  onEdit(): void
  onText(text: string): void
  onSubmit(): void
}

const MESSAGES = {
  rows: {
    name: 'tectonic.custom.rows',
    value: 'tectonic.custom.rowsValue',
    less: 'tectonic.custom.rowsLess',
    more: 'tectonic.custom.rowsMore',
    valueTestID: 'tectonic-custom-size-label',
  },
  cols: {
    name: 'tectonic.custom.cols',
    value: 'tectonic.custom.colsValue',
    less: 'tectonic.custom.colsLess',
    more: 'tectonic.custom.colsMore',
    valueTestID: 'tectonic-custom-cols-label',
  },
} as const

/** The rows or the columns: a button for one less, the number that opens typing, and a button for one more. */
export function SideStepper({ side, value, text, onStep, onEdit, onText, onSubmit }: SideStepperProps) {
  const intl = useIntl()
  const messages = MESSAGES[side]
  const name = intl.formatMessage({ id: messages.name })
  const button = (kind: 'less' | 'more') => {
    const next = kind === 'less' ? value - 1 : value + 1
    const disabled = next < CUSTOM_SIDE_MIN || next > CUSTOM_SIDE_MAX
    return (
      <Pressable
        testID={`tectonic-custom-${side}-${kind}`}
        accessibilityRole="button"
        accessibilityLabel={intl.formatMessage({ id: messages[kind] })}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onStep(next)}
        style={({ pressed }) => [styles.step, disabled && styles.stepDisabled, pressed && pressedStyles.pressed]}
      >
        <Icon name={kind === 'less' ? 'minus' : 'plus'} tone="text" size={16} />
      </Pressable>
    )
  }
  return (
    <View style={styles.stepper}>
      {button('less')}
      {text === null ? (
        <Pressable
          testID={messages.valueTestID}
          accessibilityRole="button"
          accessibilityLabel={intl.formatMessage({ id: messages.value }, { count: value })}
          onPress={onEdit}
          style={({ pressed }) => [styles.value, pressed && pressedStyles.pressed]}
        >
          <Text style={styles.valueText}>{value}</Text>
        </Pressable>
      ) : (
        <ThemedInput
          testID={`tectonic-custom-${side}`}
          accessibilityLabel={name}
          placeholder={name}
          keyboardType="number-pad"
          maxLength={2}
          value={text}
          onChangeText={onText}
          onSubmitEditing={onSubmit}
          style={styles.sizeInput}
        />
      )}
      {button('more')}
    </View>
  )
}
