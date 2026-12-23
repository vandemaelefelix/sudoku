import { StyleSheet } from 'react-native-unistyles'
import { FIXED_COLORS } from '@/theme/fixed.colors'
import { roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  // Above the shutter row: its bottom offset of 48, the shutter of 72 and a gap.
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 136,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.space.sm,
  },
  preset: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FIXED_COLORS.closeFill,
  },
  selected: { backgroundColor: FIXED_COLORS.labList },
  value: { ...roleText(theme.type.caption), color: FIXED_COLORS.closeIcon },
  selectedValue: { color: FIXED_COLORS.labActive },
}))
