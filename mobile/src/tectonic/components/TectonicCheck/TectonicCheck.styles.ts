import { StyleSheet } from 'react-native-unistyles'
import { roleText } from '@/theme/typography'

// The same looks as the check of the Sudoku panel (CorrectionCheck.styles).
export const styles = StyleSheet.create((theme) => ({
  check: { gap: theme.space.lg },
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
  answers: { flexDirection: 'row', gap: 10 },
}))
