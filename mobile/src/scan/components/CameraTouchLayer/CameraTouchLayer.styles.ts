import { StyleSheet } from 'react-native-unistyles'
import { FIXED_COLORS } from '@/theme/fixed.colors'

export const styles = StyleSheet.create({
  // The margins centre the ring on its left and top, which are the tapped point.
  ring: {
    position: 'absolute',
    width: 72,
    height: 72,
    marginLeft: -36,
    marginTop: -36,
    borderWidth: 1.5,
    borderRadius: 8,
    borderColor: FIXED_COLORS.cameraAccent,
  },
})
