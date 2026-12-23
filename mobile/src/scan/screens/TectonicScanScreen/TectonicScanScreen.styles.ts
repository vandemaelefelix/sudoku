import { StyleSheet } from 'react-native-unistyles'
import { roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.md,
    padding: theme.space.lg,
    backgroundColor: theme.colors.background,
  },
  title: { ...roleText(theme.type.status), color: theme.colors.text, textAlign: 'center' },
  reason: { ...roleText(theme.type.caption), color: theme.colors.textMuted, textAlign: 'center' },
}))
