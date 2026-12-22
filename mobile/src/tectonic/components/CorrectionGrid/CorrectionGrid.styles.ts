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
  // The edge in the panel: a filled bar in the accent, over the wall or the line.
  focus: { backgroundColor: theme.colors.accent },
  // The dev menu number of an edge. It floats over the edge and takes no touch.
  confidence: {
    position: 'absolute',
    alignSelf: 'center',
    top: '50%',
    left: '50%',
    width: 24,
    marginLeft: -12,
    marginTop: -6,
    fontSize: 9,
    lineHeight: 12,
    textAlign: 'center',
    color: theme.colors.text,
    backgroundColor: theme.colors.background,
    pointerEvents: 'none',
  },
  confidenceLow: { color: theme.components.cell.conflict },
  loose: { borderWidth: theme.shape.stroke.dot, borderColor: theme.components.cell.conflict },
}))
