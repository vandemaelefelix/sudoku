import { StyleSheet } from 'react-native-unistyles'
import { roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.md,
    borderBottomWidth: theme.shape.stroke.thin,
    borderBottomColor: theme.colors.line,
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { ...roleText(theme.type.body), fontWeight: '600', color: theme.colors.text },
  rowSub: { ...roleText(theme.type.caption), fontSize: 12, color: theme.colors.textMuted },
  caption: { ...roleText(theme.type.caption), fontSize: 12, textAlign: 'center', color: theme.colors.textMuted },
}))
