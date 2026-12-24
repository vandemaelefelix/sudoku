import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  box: { alignSelf: 'center' },
  handle: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  // Square, as every control of the design system (ADR-026).
  mark: {
    backgroundColor: theme.colors.accent,
    borderWidth: theme.shape.stroke.ring,
    borderColor: theme.colors.onAccent,
  },
}))
