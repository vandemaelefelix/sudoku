import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  answers: { flexDirection: 'row', gap: 10 },
  // The sample of the line that a button sets.
  stroke: { width: 20, height: theme.shape.gridLine.cell, backgroundColor: theme.colors.text },
  strokeThick: { height: theme.shape.gridLine.outer * 3 },
  strokeOnPrimary: { backgroundColor: theme.components.button.onPrimary },
}))
