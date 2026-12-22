import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  // The mark lies over the digit, and the fill of a selection lies under it. The blend gives the colours of the fill and
  // keeps the digit: darken keeps a dark digit on a light page, lighten a light digit on a Colour page (ADR-026).
  mark: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: theme.components.cell.selectedTile,
    mixBlendMode: theme.appearance === 'light' ? 'darken' : 'lighten',
  },
}))
