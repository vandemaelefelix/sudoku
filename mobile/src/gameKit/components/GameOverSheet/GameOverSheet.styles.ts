import { StyleSheet } from 'react-native-unistyles'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  body: {
    ...roleSized(theme.type.body),
    lineHeight: Math.round(theme.type.body.scale * 1.4),
    color: theme.colors.textMuted,
  },
  actions: { gap: theme.space.sm },
}))
