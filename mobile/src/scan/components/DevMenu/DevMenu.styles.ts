import { StyleSheet } from 'react-native-unistyles'
import { FIXED_COLORS } from '@/theme/fixed.colors'

export const styles = StyleSheet.create((theme) => ({
  // The photo and the flattened grid are camera images: they keep a dark frame in every theme.
  viewer: {
    height: 262,
    overflow: 'hidden',
    borderRadius: theme.components.panel.keyRadius,
    backgroundColor: FIXED_COLORS.dim,
  },
}))
