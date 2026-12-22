import { StyleSheet } from 'react-native-unistyles'

const DOT = 7

export const styles = StyleSheet.create((theme) => ({
  progress: {
    height: 8,
    marginTop: -theme.space.xs,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.space.sm,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: theme.shape.stroke.dot,
    borderColor: theme.colors.line,
  },
  // A layer covers the border of the dot too, so a filled dot keeps the size of an open dot.
  dotLayer: { position: 'absolute', inset: -theme.shape.stroke.dot, borderRadius: DOT / 2 },
  dotDone: { backgroundColor: theme.colors.text },
  dotNow: { backgroundColor: theme.colors.warning },
}))
