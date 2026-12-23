import { StyleSheet } from 'react-native-unistyles'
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
  // The touch target keeps its size. Only the circle inside it scales.
  preset: { width: 44, height: 44 },
  circle: { flex: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  value: roleText(theme.type.caption),
}))
