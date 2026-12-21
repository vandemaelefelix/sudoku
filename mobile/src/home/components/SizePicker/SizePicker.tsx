import { useCallback } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  findNodeHandle,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type Text as TextType,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isTectonicPairAllowed, TECTONIC_SIZES, type Level } from '@sudoku/core'
import { isDevelopmentVariant } from '@/utils/appVariant.utils'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { DevSizeForm } from './DevSizeForm'
import { DEV_NAME, DEV_SIZES, SIZE_IDS, SIZE_NAMES } from './SizePicker.constants'
import { styles } from './SizePicker.styles'

type SizePickerProps = {
  /** The level that the player tapped. Null keeps the sheet closed. */
  level: Level | null
  onPick(size: { rows: number; cols: number }): void
  onClose(): void
  /** The puzzle is being made. The sheet stays open, shows this and takes no tap. */
  busy?: boolean
}

function noop(): void {}

/** The sheet after a level tap on the Tectonic side. It lists only the sizes that allow the level (TF-08, TF-33). */
export function SizePicker({ level, onPick, onClose, busy = false }: SizePickerProps) {
  const intl = useIntl()
  const close = busy ? noop : onClose
  // The screen reader reads the title first, because the sheet covers the home menu.
  const focusTitle = useCallback((node: TextType | null) => {
    const handle = node === null ? null : findNodeHandle(node)
    if (handle !== null) AccessibilityInfo.setAccessibilityFocus(handle)
  }, [])
  const { bottom } = useSafeAreaInsets()
  const sizes =
    level === null ? [] : TECTONIC_SIZES.filter((size) => isTectonicPairAllowed(size.rows, size.cols, level))
  return (
    <Modal visible={level !== null} transparent animationType="slide" onRequestClose={close}>
      {/* A Modal is its own window on Android, so the sheet must move above the keyboard itself. */}
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable
          testID="tectonic-size-backdrop"
          importantForAccessibility="no"
          accessibilityElementsHidden
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View
          testID="tectonic-size-picker"
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottom + 20 }]}
        >
          <Text ref={focusTitle} accessibilityRole="header" style={styles.title}>
            {intl.formatMessage(
              { id: 'tectonic.size.title' },
              { level: level === null ? '' : intl.formatMessage({ id: LEVEL_LABELS[level] }) },
            )}
          </Text>
          {sizes.map(({ rows, cols }) => {
            const key = rows as keyof typeof SIZE_NAMES
            const name = intl.formatMessage({ id: SIZE_NAMES[key] })
            const label = intl.formatMessage({ id: 'tectonic.size.option' }, { name, rows, cols })
            return (
              <Pressable
                key={rows}
                testID={`tectonic-size-${SIZE_IDS[key]}`}
                accessibilityRole="button"
                accessibilityLabel={label}
                disabled={busy}
                onPress={() => onPick({ rows, cols })}
                style={({ pressed }) => [styles.button, pressed && pressedStyles.pressed]}
              >
                <Text style={styles.label}>{label}</Text>
              </Pressable>
            )
          })}
          {(__DEV__ || isDevelopmentVariant()) &&
            level !== null &&
            DEV_SIZES.map(({ rows, cols }) => (
              <Pressable
                key={`dev-${rows}x${cols}`}
                testID={`tectonic-size-dev-${rows}x${cols}`}
                accessibilityRole="button"
                disabled={busy}
                onPress={() => onPick({ rows, cols })}
                style={({ pressed }) => [styles.button, pressed && pressedStyles.pressed]}
              >
                <Text style={styles.label}>
                  {intl.formatMessage({ id: 'tectonic.size.option' }, { name: DEV_NAME, rows, cols })}
                </Text>
              </Pressable>
            ))}
          {(__DEV__ || isDevelopmentVariant()) && level !== null && <DevSizeForm onPick={onPick} busy={busy} />}
          {busy && (
            <View accessibilityLiveRegion="polite" style={styles.busy}>
              <ActivityIndicator />
              <Text style={styles.cancelLabel}>{intl.formatMessage({ id: 'tectonic.size.busy' })}</Text>
            </View>
          )}
          <Pressable
            testID="tectonic-size-cancel"
            accessibilityRole="button"
            disabled={busy}
            onPress={onClose}
            style={({ pressed }) => [styles.cancel, pressed && pressedStyles.pressed]}
          >
            <Text style={styles.cancelLabel}>{intl.formatMessage({ id: 'common.cancel' })}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
