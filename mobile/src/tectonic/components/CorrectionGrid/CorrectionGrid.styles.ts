import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  board: { alignSelf: 'center' },
  // The tints lie under the walls. The padding is the frame of the grid, which the walls layer draws over.
  tints: {
    position: 'absolute',
    left: 0,
    top: 0,
    padding: theme.shape.gridLine.outer,
    borderRadius: theme.shape.radius.sm,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  tintRow: { flexDirection: 'row' },
  tint: (size: number, tint: number) => ({
    width: size,
    height: size,
    backgroundColor: theme.components.cell.regionTints[tint],
  }),
  lines: { position: 'absolute', left: 0, top: 0 },
  edge: { position: 'absolute', borderRadius: theme.shape.radius.sm },
  unsure: {
    borderWidth: theme.shape.stroke.dot,
    borderStyle: 'dashed',
    borderColor: theme.components.checkRing.color,
  },
  loose: { borderWidth: theme.shape.stroke.dot, borderColor: theme.components.cell.conflict },
  ring: {
    position: 'absolute',
    borderWidth: theme.shape.stroke.dot,
    borderStyle: 'dashed',
    borderColor: theme.components.checkRing.color,
    borderRadius: theme.components.checkRing.round ? theme.shape.radius.pill : theme.shape.radius.sm,
    pointerEvents: 'none',
  },
}))
