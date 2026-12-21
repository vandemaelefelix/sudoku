import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    position: 'absolute',
    bottom: theme.space.sm,
    borderWidth: theme.shape.stroke.thin,
    borderColor: theme.colors.lineStrong,
    borderRadius: theme.shape.radius.sm,
    overflow: 'hidden',
  },
  // A see-through fill of its own, so the border and the viewport rectangle stay solid.
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.colors.surface,
    opacity: 0.7,
  },
  bottomRight: {
    right: theme.space.sm,
  },
  bottomLeft: {
    left: theme.space.sm,
  },
  viewport: {
    position: 'absolute',
    borderWidth: theme.shape.stroke.dot,
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.accentSoft,
    opacity: theme.opacity.pressed,
  },
}))
