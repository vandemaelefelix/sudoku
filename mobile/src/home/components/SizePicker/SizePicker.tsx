import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isTectonicPairAllowed, TECTONIC_SIZES, type Level } from '@sudoku/core'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { SIZE_IDS, SIZE_NAMES } from './SizePicker.constants'
import { styles } from './SizePicker.styles'

type SizePickerProps = {
  /** The level that the player tapped. Null keeps the sheet closed. */
  level: Level | null
  onPick(size: { rows: number; cols: number }): void
  onClose(): void
}

/** The sheet after a level tap on the Tectonic side. It lists only the sizes that allow the level (TF-08, TF-33). */
export function SizePicker({ level, onPick, onClose }: SizePickerProps) {
  const intl = useIntl()
  const { bottom } = useSafeAreaInsets()
  const sizes =
    level === null ? [] : TECTONIC_SIZES.filter((size) => isTectonicPairAllowed(size.rows, size.cols, level))
  return (
    <Modal visible={level !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          testID="tectonic-size-picker"
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottom + 20 }]}
        >
          <Text accessibilityRole="header" style={styles.title}>
            {intl.formatMessage(
              { id: 'tectonic.size.title' },
              { level: level === null ? '' : intl.formatMessage({ id: LEVEL_LABELS[level] }) },
            )}
          </Text>
          {sizes.map(({ rows, cols }) => {
            const key = rows as keyof typeof SIZE_NAMES
            const name = intl.formatMessage({ id: SIZE_NAMES[key] })
            return (
              <Pressable
                key={rows}
                testID={`tectonic-size-${SIZE_IDS[key]}`}
                accessibilityRole="button"
                accessibilityLabel={intl.formatMessage({ id: 'tectonic.size.option' }, { name, rows, cols })}
                onPress={() => onPick({ rows, cols })}
                style={({ pressed }) => [styles.button, pressed && pressedStyles.pressed]}
              >
                <Text style={styles.label}>
                  {intl.formatMessage({ id: 'tectonic.size.option' }, { name, rows, cols })}
                </Text>
              </Pressable>
            )
          })}
          <Pressable
            testID="tectonic-size-cancel"
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [styles.cancel, pressed && pressedStyles.pressed]}
          >
            <Text style={styles.cancelLabel}>{intl.formatMessage({ id: 'common.cancel' })}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}
