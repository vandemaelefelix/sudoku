import { StyleSheet } from 'react-native-unistyles'
import { roleSized } from '@/theme/typography'
import { contentInset } from '@/theme/content'

// Unistyles reads the safe-area insets natively, so the menu needs no insets hook.
export const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    gap: theme.space.md,
    paddingTop: rt.insets.top + theme.space.xxl,
    paddingBottom: rt.insets.bottom + theme.space.lg,
    paddingHorizontal: contentInset(theme, rt.screen.width),
    backgroundColor: theme.colors.background,
  },
  menu: { flex: 1, gap: theme.space.md },
  title: {
    ...roleSized(theme.type.title),
    color: theme.colors.text,
    marginBottom: theme.space.lg,
  },
  noStats: { ...roleSized(theme.type.caption), color: theme.colors.textMuted },
  links: { flexDirection: 'row', gap: theme.space.md, marginTop: 'auto' },
}))
