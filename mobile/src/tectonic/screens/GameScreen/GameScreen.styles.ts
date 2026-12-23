import { StyleSheet } from 'react-native-unistyles'
import { contentInset } from '@/theme/content'
import { roleSized } from '@/theme/typography'

// Unistyles reads the safe-area insets natively, so the screen needs no insets hook and no render for them.
export const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    // A stacking context of its own. Without it, the zoomed board (zIndex -1) draws behind the background of this view.
    zIndex: 0,
    paddingTop: rt.insets.top,
    paddingBottom: rt.insets.bottom + theme.space.lg,
    paddingHorizontal: contentInset(theme, rt.screen.width),
    backgroundColor: theme.colors.background,
  },
  caption: { ...roleSized(theme.type.caption), color: theme.colors.textMuted, textAlign: 'center' },
}))
