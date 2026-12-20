import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  board: { alignSelf: 'center' },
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
