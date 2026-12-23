import { StyleSheet } from 'react-native-unistyles'
import { contentInset } from '@/theme/content'
import { roleSized } from '@/theme/typography'

// The room of each part of a game screen, so the board does not move when the game arrives.
export const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    paddingTop: rt.insets.top,
    paddingBottom: rt.insets.bottom + theme.space.lg,
    paddingHorizontal: contentInset(theme, rt.screen.width),
    backgroundColor: theme.colors.background,
  },
  header: { height: theme.size.header },
  caption: { ...roleSized(theme.type.caption) },
  space: { flex: 1, alignItems: 'center', justifyContent: 'center', marginVertical: theme.space.sm },
  grid: { borderRadius: theme.shape.radius.sm, overflow: 'hidden', backgroundColor: theme.components.cell.fill },
  blankFrame: {
    flex: 1,
    borderRadius: theme.shape.radius.sm,
    borderWidth: theme.shape.gridLine.outer,
    borderColor: theme.components.grid.frame,
  },
  // The tool row and two rows of keys: the height of the dock of a game.
  dock: { height: theme.size.tool + 2 * theme.size.key.height + theme.space.md + theme.space.sm },
}))
