import type { ReactNode } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '@/components/Icon'
import { PanelButton } from '@/components/PanelButton'
import { Toggle } from '@/components/Toggle'
import { SAVE_TEXT, SHEET_PADDING, type SaveState } from './DevMenuSheet.constants'
import { styles } from './DevMenuSheet.styles'

type DevMenuSheetProps = {
  visible: boolean
  onClose(): void
  /** The body of the menu, between the header and the Save button. */
  children: ReactNode
  saveState: SaveState
  /** Saves the scan with the corrections on the phone (SUD-02). Without it, the sheet shows no Save button. */
  onSave?: (() => void) | undefined
  /** The line under the Save button. */
  saveCaption: string
}

/** The switch of a dev menu row. */
export function DevSwitchRow({
  label,
  sub,
  value,
  onChange,
}: {
  label: string
  sub: string
  value: boolean
  onChange(on: boolean): void
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      <Toggle testID={`switch-${label}`} label={label} hint={sub} value={value} onChange={onChange} />
    </View>
  )
}

/** The shell of the dev menu of a correction screen. Development builds only: the screen renders it only under __DEV__. */
export function DevMenuSheet({ visible, onClose, children, saveState, onSave, saveCaption }: DevMenuSheetProps) {
  const { bottom } = useSafeAreaInsets()
  const busy = saveState === 'saving' || saveState === 'saved'
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="Close the developer menu" onPress={onClose} style={styles.dismiss} />
        <View
          testID="dev-menu"
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: bottom + SHEET_PADDING }]}
        >
          <View style={styles.head}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>Developer</Text>
              <Text style={styles.note}>Dev build only</Text>
            </View>
            <Pressable
              testID="dev-close"
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.close}
            >
              <Icon name="close" tone="textMuted" />
            </Pressable>
          </View>
          {children}
          {onSave && (
            <>
              <PanelButton testID="save" label={SAVE_TEXT[saveState]} kind="primary" disabled={busy} onPress={onSave} />
              <Text style={styles.caption}>{saveCaption}</Text>
            </>
          )}
        </View>
      </View>
    </Modal>
  )
}
