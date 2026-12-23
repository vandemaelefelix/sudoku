import { StyleSheet } from 'react-native-unistyles'
import { FIXED_COLORS } from '@/theme/fixed.colors'
import { roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme, rt) => ({
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 48, alignItems: 'center', justifyContent: 'center' },
  // Centred in the left part of the row, clear of the shutter, on the line through the shutter centre.
  library: { position: 'absolute', left: 0, width: '40%', alignItems: 'center' },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: FIXED_COLORS.shutterRing,
    backgroundColor: FIXED_COLORS.shutterFill,
  },
  hint: {
    position: 'absolute',
    left: theme.space.lg,
    right: theme.space.lg,
    top: rt.insets.top + 72,
    textAlign: 'center',
    ...roleText(theme.type.caption),
    color: FIXED_COLORS.closeIcon,
  },
}))
