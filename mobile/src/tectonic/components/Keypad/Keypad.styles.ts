import { StyleSheet } from 'react-native-unistyles'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  keypad: { gap: theme.space.sm, marginTop: theme.space.md },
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
  locked: { opacity: theme.opacity.locked },
  digit: { ...roleSized(theme.type.key), color: theme.components.key.digit },
}))
