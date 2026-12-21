import { StyleSheet } from 'react-native-unistyles'
import { roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  section: { gap: theme.space.xs },
  heading: { ...roleText(theme.type.eyebrow), color: theme.colors.textMuted },
  line: { ...roleText(theme.type.caption), fontSize: 12, color: theme.colors.text },
}))
