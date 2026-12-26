import { Pressable } from 'react-native'
import { BusyWave } from '@/components/BusyWave'
import { Icon } from '@/components/Icon'
import { useIntl } from '@/i18n/hooks/useIntl'
import { FIXED_COLORS } from '@/theme/fixed.colors'
import { pressedStyles } from '@/theme/pressed.styles'
import { styles } from './LibraryButton.styles'

/** Opens the photo picker over the live camera. busy: the photo is picked, and the wave line takes the place of the icon. A light icon on a dark disc stays readable on any image, like the close button. */
export function LibraryButton({ onPress, busy = false }: { onPress(): void; busy?: boolean }) {
  const intl = useIntl()
  return (
    <Pressable
      testID="scan-library"
      accessibilityRole="button"
      accessibilityLabel={intl.formatMessage({ id: 'scan.camera.library' })}
      accessibilityHint={intl.formatMessage({ id: 'scan.camera.libraryHint' })}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.button, pressed && pressedStyles.pressed]}
    >
      {busy ? (
        <BusyWave color={FIXED_COLORS.closeIcon} />
      ) : (
        <Icon name="photo" tone="text" color={FIXED_COLORS.closeIcon} />
      )}
    </Pressable>
  )
}
