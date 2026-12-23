import { StyleSheet } from 'react-native-unistyles'
import { roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  card: { gap: theme.space.lg },
  // The same box as the progress dots (CheckProgress.styles).
  noProgress: { height: 8, marginTop: -theme.space.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: theme.space.lg },
  text: { flex: 1, minWidth: 0, gap: theme.space.xs },
  question: { ...roleText(theme.type.question), color: theme.colors.text },
  place: { ...roleText(theme.type.eyebrow), color: theme.colors.textMuted },
  close: {
    alignSelf: 'flex-start',
    width: theme.size.touch,
    height: theme.size.touch,
    marginTop: -10,
    marginRight: -12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { justifyContent: 'flex-end' },
  largeCrop: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}))
