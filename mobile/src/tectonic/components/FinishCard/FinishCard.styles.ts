import { StyleSheet } from 'react-native-unistyles'
import { roleFont, roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme, rt) => ({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: rt.insets.top,
    paddingBottom: rt.insets.bottom,
    paddingHorizontal: theme.space.lg,
    backgroundColor: theme.colors.scrimStrong,
  },
  card: {
    width: '100%',
    maxWidth: theme.size.content,
    gap: theme.space.sm,
    padding: theme.space.xl,
    borderRadius: theme.shape.radius.xl,
    borderWidth: theme.shape.stroke.thin,
    borderColor: theme.colors.line,
    backgroundColor: theme.colors.surface,
    boxShadow: theme.elevation.sheet,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...roleSized(theme.type.title), flex: 1, color: theme.colors.text },
  badge: {
    paddingVertical: theme.space.xs,
    paddingHorizontal: theme.space.sm,
    borderRadius: theme.shape.radius.pill,
    backgroundColor: theme.colors.accent,
  },
  badgeText: { ...roleFont(theme.type.label), color: theme.colors.onAccent },
  time: { ...roleFont(theme.type.timer), fontSize: 48, fontVariant: ['tabular-nums'], color: theme.colors.text },
  detail: { ...roleSized(theme.type.body), color: theme.colors.textMuted },
  newPuzzle: {
    minHeight: theme.size.touch + theme.space.xs,
    marginTop: theme.space.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.shape.radius.pill,
    backgroundColor: theme.colors.accent,
  },
  newPuzzleText: { ...roleSized(theme.type.button), color: theme.colors.onAccent },
  home: { minHeight: theme.size.touch, alignItems: 'center', justifyContent: 'center' },
  homeText: { ...roleSized(theme.type.body), color: theme.colors.textMuted },
}))
