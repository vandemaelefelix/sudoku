import { StyleSheet } from 'react-native-unistyles'

// ADR-015, point 6: the frame draws the outer edge, and the cells draw the walls and lines between them.
export const styles = StyleSheet.create((theme) => ({
  frame: {
    alignSelf: 'center',
    padding: theme.shape.gridLine.outer,
    borderRadius: theme.shape.radius.sm,
    overflow: 'hidden',
    backgroundColor: theme.components.grid.frame,
  },
  row: { flexDirection: 'row' },
}))
