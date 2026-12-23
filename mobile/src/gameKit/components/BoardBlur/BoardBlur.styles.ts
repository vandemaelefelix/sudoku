import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  cover: {
    position: 'absolute',
    right: 0,
    left: 0,
  },
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  // Over the blur, so the text and the icons on it keep their contrast with a digit behind them.
  wash: {
    backgroundColor: theme.colors.background,
  },
}))
