import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  flash: { position: 'absolute', inset: 0, pointerEvents: 'none' },
  flashHint: { backgroundColor: theme.colors.accent },
  flashUndo: { backgroundColor: theme.colors.textMuted },
}))
