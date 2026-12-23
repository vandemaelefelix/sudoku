import { StyleSheet } from 'react-native-unistyles'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  // The flow layout gives no gap under the bar, so the first part keeps the gap of the stacked screens.
  controls: { gap: theme.space.md, marginTop: theme.space.lg, marginBottom: theme.space.md },
  card: { marginBottom: theme.space.xl + theme.space.xs },
  message: { ...roleSized(theme.type.body), color: theme.colors.textMuted, marginTop: theme.space.lg },
  stripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: theme.space.md,
    paddingBottom: theme.space.sm,
  },
  stripTitle: { ...roleSized(theme.type.body), color: theme.colors.text },
  stripNote: { ...roleSized(theme.type.caption), color: theme.colors.textMuted },
  settings: {
    marginTop: theme.space.xxl + theme.space.sm,
    borderTopWidth: theme.shape.stroke.thin,
    borderTopColor: theme.colors.line,
  },
}))
