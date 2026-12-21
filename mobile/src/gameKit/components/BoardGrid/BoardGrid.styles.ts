import { StyleSheet } from 'react-native-unistyles'

// ADR-015, point 6: the frame draws the outer edge. BoardLines draws the walls and lines over the cells (ADR-037).
export const styles = StyleSheet.create((theme) => ({
  frame: {
    alignSelf: 'center',
    padding: theme.shape.gridLine.outer,
    borderRadius: theme.shape.radius.sm,
    overflow: 'hidden',
    backgroundColor: theme.components.grid.frame,
  },
  // A frame that draws nothing, for the correction board: it only keeps the room of the frame. BoardLines draws the frame and the lines.
  bareFrame: { alignSelf: 'center', padding: theme.shape.gridLine.outer },
  // Without a fixed width the frame takes the width of its parent and measures it.
  stretch: { alignSelf: 'stretch' },
  row: { flexDirection: 'row' },
}))
