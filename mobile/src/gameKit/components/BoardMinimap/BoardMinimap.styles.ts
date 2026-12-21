import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    position: 'absolute',
    bottom: theme.space.sm,
    borderWidth: theme.shape.stroke.thin,
    borderColor: theme.colors.lineStrong,
    borderRadius: theme.shape.radius.sm,
    backgroundColor: theme.colors.surface,
    overflow: 'hidden',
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
