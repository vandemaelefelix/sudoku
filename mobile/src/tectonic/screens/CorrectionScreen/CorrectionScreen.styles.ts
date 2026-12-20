import { StyleSheet } from 'react-native-unistyles'
import { contentInset } from '@/theme/content'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    paddingTop: rt.insets.top,
    paddingBottom: rt.insets.bottom + theme.space.lg,
    paddingHorizontal: contentInset(theme, rt.screen.width),
    backgroundColor: theme.colors.background,
    gap: theme.space.sm,
  },
  help: { ...roleSized(theme.type.caption), color: theme.colors.textMuted, textAlign: 'center' },
  board: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  issue: { ...roleSized(theme.type.caption), color: theme.components.cell.conflict, textAlign: 'center' },
}))
