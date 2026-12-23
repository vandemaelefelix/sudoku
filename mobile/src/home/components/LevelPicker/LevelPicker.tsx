import { useCallback } from 'react'
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type Text as TextType,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Level, TectonicSize } from '@sudoku/core'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { SIZE_NAMES } from './LevelPicker.constants'
import { styles } from './LevelPicker.styles'

type LevelPickerProps = {
  /** The preset size that the player tapped. Null keeps the sheet closed. */
  size: TectonicSize | null
  onPick(level: Level): void
  onClose(): void
}

/** The sheet after a preset size tap on the Tectonic side. It lists only the allowed levels of that size (TF-08, TF-33). */
export function LevelPicker({ size, onPick, onClose }: LevelPickerProps) {
  const intl = useIntl()
  const { bottom } = useSafeAreaInsets()
  const focusTitle = useCallback((node: TextType | null) => {
    const handle = node === null ? null : findNodeHandle(node)
    if (handle !== null) AccessibilityInfo.setAccessibilityFocus(handle)
  }, [])
  const sizeName = size === null ? '' : intl.formatMessage({ id: SIZE_NAMES[size.rows as keyof typeof SIZE_NAMES] })
  return (
    <Modal visible={size !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          testID="tectonic-level-backdrop"
          importantForAccessibility="no"
          accessibilityElementsHidden
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          testID="tectonic-level-picker"
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottom + 20 }]}
        >
          <View>
            <Text ref={focusTitle} accessibilityRole="header" style={styles.title}>
              {intl.formatMessage({ id: 'tectonic.level.title' }, { name: sizeName })}
            </Text>
            {size !== null && (
              <Text style={styles.dimensions}>
                {intl.formatMessage({ id: 'tectonic.size.dimensions' }, { rows: size.rows, cols: size.cols })}
              </Text>
            )}
          </View>
          {size?.levels.map((level) => {
            const label = intl.formatMessage({ id: LEVEL_LABELS[level] })
            return (
              <Pressable
                key={level}
                testID={`tectonic-level-${level}`}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => onPick(level)}
                style={({ pressed }) => [styles.button, pressed && pressedStyles.pressed]}
              >
                <Text style={styles.label}>{label}</Text>
              </Pressable>
            )
          })}
          <Pressable
            testID="tectonic-level-cancel"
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
