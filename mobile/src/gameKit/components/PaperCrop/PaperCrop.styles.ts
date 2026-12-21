import { StyleSheet } from 'react-native-unistyles'

const SIDE = 64
const DOT = 6

export const styles = StyleSheet.create((theme) => ({
  frame: { width: SIDE, height: SIDE },
  crop: { width: SIDE, height: SIDE, overflow: 'hidden', backgroundColor: theme.colors.background },
  dot: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    marginLeft: -DOT / 2,
    marginTop: -DOT / 2,
    borderRadius: DOT / 2,
    backgroundColor: theme.colors.lineStrong,
  },
}))
