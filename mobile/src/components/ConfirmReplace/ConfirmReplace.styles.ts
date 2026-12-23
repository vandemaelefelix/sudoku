import { StyleSheet } from 'react-native-unistyles'
import { roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  body: { ...roleText(theme.type.body), color: theme.colors.textMuted },
}))
