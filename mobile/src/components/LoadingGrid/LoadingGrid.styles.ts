import { StyleSheet } from 'react-native-unistyles'
import { contentInset } from '@/theme/content'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    paddingTop: rt.insets.top + theme.size.header,
    paddingBottom: rt.insets.bottom + theme.space.lg,
    paddingHorizontal: contentInset(theme, rt.screen.width),
    backgroundColor: theme.colors.background,
  },
  underlay: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    height: rt.screen.height,
    backgroundColor: theme.colors.background,
  },
  caption: { ...roleSized(theme.type.caption), color: theme.colors.textMuted, textAlign: 'center' },
  board: { flex: 1, alignItems: 'center', justifyContent: 'center', marginVertical: theme.space.sm },
}))
