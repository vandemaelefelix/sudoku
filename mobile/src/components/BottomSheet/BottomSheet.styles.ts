import { StyleSheet } from 'react-native-unistyles'
import { roleSized, roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  fill: { flex: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.colors.scrim },
  dismiss: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: {
    // Lets a tall sheet fit under the top inset, so that a ScrollView in it can scroll.
    flexShrink: 1,
    width: '100%',
    paddingTop: theme.space.xl,
    borderTopWidth: theme.shape.stroke.dot,
    borderTopColor: theme.colors.accent,
    backgroundColor: theme.components.panel.fill,
    boxShadow: theme.elevation.sheet,
  },
  content: {
    flexShrink: 1,
    width: '100%',
    maxWidth: theme.size.content,
    alignSelf: 'center',
    gap: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
  title: { ...roleText(theme.type.question), color: theme.colors.text },
  subtitle: { ...roleSized(theme.type.caption), color: theme.colors.textMuted },
}))
