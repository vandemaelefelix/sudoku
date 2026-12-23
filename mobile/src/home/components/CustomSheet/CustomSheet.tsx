import { useCallback, useState } from 'react'
import {
  AccessibilityInfo,
  findNodeHandle,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type Text as TextType,
} from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { withUnistyles } from 'react-native-unistyles'
import { defaultTectonicMaxRegionSize, smallestTectonicMaxRegionSize } from '@sudoku/core'
import { CUSTOM_SIDE_MAX, CUSTOM_SIDE_MIN } from '@/home/constants/customTectonic.constants'
import type { CustomTectonicSettings } from '@/home/utils/customTectonicSetting.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { pressedStyles } from '@/theme/pressed.styles'
import { DifficultyBars } from './DifficultyBars'
import { RegionSizePicker } from './RegionSizePicker'
import { SizeGridDrag } from './SizeGridDrag'
import { styles } from './CustomSheet.styles'

const ThemedInput = withUnistyles(TextInput, (theme) => ({ placeholderTextColor: theme.colors.textMuted }))

export type CustomDraft = {
  readonly rows: number
  readonly cols: number
  /** Null until the player picks a region size explicitly. Then the UI tracks the generator default (5, or 6 over 12). */
  readonly maxRegionChoice: number | null
  readonly level: CustomTectonicSettings['level']
}

type CustomSheetProps = {
  visible: boolean
  draft: CustomDraft
  error: string | null
  onChange(draft: CustomDraft): void
  onStart(settings: CustomTectonicSettings): void
  onClose(): void
}

function parseSide(text: string): number | null {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= CUSTOM_SIDE_MIN && value <= CUSTOM_SIDE_MAX ? value : null
}

/** Custom Tectonic puzzle sheet: drag grid, typed dimensions, region size shape, rising difficulty bars and Start. */
export function CustomSheet({ visible, draft, error, onChange, onStart, onClose }: CustomSheetProps) {
  const intl = useIntl()
  const { top, bottom } = useSafeAreaInsets()
  const [editingSize, setEditingSize] = useState(false)
  const [rowsText, setRowsText] = useState(String(draft.rows))
  const [colsText, setColsText] = useState(String(draft.cols))
  const minRegionSize = smallestTectonicMaxRegionSize(draft.rows, draft.cols)
  // The draft keeps a choice of 4, so it returns when the player shrinks the grid again.
  const maxRegionSize = Math.max(
    draft.maxRegionChoice ?? defaultTectonicMaxRegionSize(draft.rows, draft.cols),
    minRegionSize,
  )
  const rowsInvalid = editingSize && parseSide(rowsText) === null
  const colsInvalid = editingSize && parseSide(colsText) === null
  const sizeInvalid = rowsInvalid || colsInvalid

  const focusTitle = useCallback((node: TextType | null) => {
    const handle = node === null ? null : findNodeHandle(node)
    if (handle !== null) AccessibilityInfo.setAccessibilityFocus(handle)
  }, [])

  const openSizeEdit = () => {
    setRowsText(String(draft.rows))
    setColsText(String(draft.cols))
    setEditingSize(true)
  }

  const updateRowsText = (text: string) => {
    setRowsText(text)
    const parsed = parseSide(text)
    if (parsed !== null) onChange({ ...draft, rows: parsed })
  }

  const updateColsText = (text: string) => {
    setColsText(text)
    const parsed = parseSide(text)
    if (parsed !== null) onChange({ ...draft, cols: parsed })
  }

  const start = () => {
    if (sizeInvalid) return
    setEditingSize(false)
    onStart({ rows: draft.rows, cols: draft.cols, maxRegionSize, level: draft.level })
  }

  const close = () => {
    setEditingSize(false)
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      {/* On Android a Modal is its own window, so GestureHandlerRootView must wrap the sheet for Pan gestures. */}
      <GestureHandlerRootView style={styles.gestureRoot}>
        <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
          <Pressable
            testID="tectonic-custom-backdrop"
            importantForAccessibility="no"
            accessibilityElementsHidden
            onPress={close}
            style={StyleSheet.absoluteFill}
          />
          <View
            testID="tectonic-custom-sheet"
            accessibilityViewIsModal
            style={[styles.sheet, { marginTop: top, paddingBottom: bottom + 20 }]}
          >
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>
              <Text ref={focusTitle} accessibilityRole="header" style={styles.title}>
                {intl.formatMessage({ id: 'tectonic.custom.title' })}
              </Text>
              <View style={styles.gridSection}>
                <SizeGridDrag
                  rows={draft.rows}
                  cols={draft.cols}
                  onChange={({ rows, cols }) => {
                    onChange({ ...draft, rows, cols })
                    if (editingSize) {
                      setRowsText(String(rows))
                      setColsText(String(cols))
                    }
                  }}
                />
                {editingSize ? (
                  <View style={styles.sizeEditRow}>
                    <ThemedInput
                      testID="tectonic-custom-rows"
                      accessibilityLabel={intl.formatMessage({ id: 'tectonic.custom.rows' })}
                      placeholder={intl.formatMessage({ id: 'tectonic.custom.rows' })}
                      keyboardType="number-pad"
                      maxLength={2}
                      value={rowsText}
                      onChangeText={updateRowsText}
                      onSubmitEditing={() => !sizeInvalid && setEditingSize(false)}
                      style={styles.sizeInput}
                    />
                    <Text style={styles.sizeText}>×</Text>
                    <ThemedInput
                      testID="tectonic-custom-cols"
                      accessibilityLabel={intl.formatMessage({ id: 'tectonic.custom.cols' })}
                      placeholder={intl.formatMessage({ id: 'tectonic.custom.cols' })}
                      keyboardType="number-pad"
                      maxLength={2}
                      value={colsText}
                      onChangeText={updateColsText}
                      onSubmitEditing={() => !sizeInvalid && setEditingSize(false)}
                      style={styles.sizeInput}
                    />
                  </View>
                ) : (
                  <Pressable
                    testID="tectonic-custom-size-label"
                    accessibilityRole="button"
                    accessibilityLabel={intl.formatMessage(
                      { id: 'tectonic.custom.sizeLabel' },
                      { rows: draft.rows, cols: draft.cols },
                    )}
                    onPress={openSizeEdit}
                    style={({ pressed }) => [styles.sizeButton, pressed && pressedStyles.pressed]}
                  >
                    <Text style={styles.sizeText}>
                      {intl.formatMessage({ id: 'tectonic.size.dimensions' }, { rows: draft.rows, cols: draft.cols })}
                    </Text>
                  </Pressable>
                )}
                {sizeInvalid && (
                  <Text testID="tectonic-custom-size-error" accessibilityLiveRegion="polite" style={styles.sizeError}>
                    {intl.formatMessage(
                      { id: 'tectonic.custom.sizeError' },
                      { min: CUSTOM_SIDE_MIN, max: CUSTOM_SIDE_MAX },
                    )}
                  </Text>
                )}
              </View>
              <RegionSizePicker
                value={maxRegionSize}
                min={minRegionSize}
                onChange={(chosen) => onChange({ ...draft, maxRegionChoice: chosen })}
              />
              <DifficultyBars value={draft.level} onChange={(level) => onChange({ ...draft, level })} />
              {error !== null && (
                <View testID="tectonic-custom-error" accessibilityLiveRegion="polite" style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}
              <Pressable
                testID="tectonic-custom-start"
                accessibilityRole="button"
                disabled={sizeInvalid}
                onPress={start}
                style={({ pressed }) => [
                  styles.startButton,
                  sizeInvalid && styles.startDisabled,
                  pressed && pressedStyles.pressed,
                ]}
              >
                <Text style={styles.startLabel}>{intl.formatMessage({ id: 'tectonic.custom.start' })}</Text>
              </Pressable>
              <Pressable
                testID="tectonic-custom-cancel"
                accessibilityRole="button"
                onPress={close}
                style={({ pressed }) => [styles.cancel, pressed && pressedStyles.pressed]}
              >
                <Text style={styles.cancelLabel}>{intl.formatMessage({ id: 'common.cancel' })}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  )
}
