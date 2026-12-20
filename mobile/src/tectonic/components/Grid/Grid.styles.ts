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
  // A frame that draws nothing, for the correction board: it only keeps the room of the frame. A canvas draws the frame and the lines.
  bareFrame: { alignSelf: 'center', padding: theme.shape.gridLine.outer },
  row: { flexDirection: 'row' },
}))
