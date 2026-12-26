import { StyleSheet } from 'react-native-unistyles'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
    backgroundColor: theme.colors.background,
  },
  text: { ...roleSized(theme.type.body), textAlign: 'center', color: theme.colors.text },
  actions: { alignSelf: 'center', width: '100%', maxWidth: theme.size.content, gap: theme.space.sm },
}))
