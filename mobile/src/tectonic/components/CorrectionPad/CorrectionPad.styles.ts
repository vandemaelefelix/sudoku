import { StyleSheet } from 'react-native-unistyles'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  pad: { gap: theme.space.sm },
  row: { flexDirection: 'row', justifyContent: 'center', gap: theme.space.sm },
  key: {
    width: theme.size.key.width,
    height: theme.size.key.height,
    borderRadius: theme.shape.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.components.key.fill,
    boxShadow: theme.elevation.key,
  },
  current: { backgroundColor: theme.components.button.primary },
  digit: { ...roleSized(theme.type.key), color: theme.components.key.digit },
  currentDigit: { color: theme.components.button.onPrimary },
  empty: { ...roleSized(theme.type.caption), color: theme.colors.textMuted },
}))
