import { StyleSheet } from 'react-native-unistyles'
import { roleSized, roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  body: { ...roleText(theme.type.body), color: theme.colors.textMuted },
  link: {
    ...roleSized(theme.type.caption),
    color: theme.colors.textMuted,
    textDecorationLine: 'underline',
  },
  linkTarget: { minHeight: theme.size.touch, justifyContent: 'center', alignItems: 'center' },
}))
