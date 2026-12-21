import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => {
  // The page colour is a #rrggbb value, so two more zeros make it see-through.
  const gradient = (to: string) =>
    `linear-gradient(to ${to}, ${theme.colors.background} 0%, ${theme.colors.background}00 100%)`
  return {
    left: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: 24,
      experimental_backgroundImage: gradient('right'),
    },
    top: {
      position: 'absolute',
      top: 0,
      right: 0,
      left: 0,
      height: 24,
      experimental_backgroundImage: gradient('bottom'),
    },
    right: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      width: 24,
      experimental_backgroundImage: gradient('left'),
    },
    bottom: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      left: 0,
      height: 24,
      experimental_backgroundImage: gradient('top'),
    },
  }
})
