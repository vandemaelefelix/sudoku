import { StyleSheet } from 'react-native-unistyles'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  header: { height: theme.size.header, flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, flexDirection: 'row' },
  end: { justifyContent: 'flex-end' },
  back: {
    width: theme.size.touch,
    height: theme.size.touch,
    // The icon, not the touch area, lines up with the screen margin.
    marginLeft: -(theme.size.touch - theme.size.icon) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  area: { minHeight: theme.size.touch, justifyContent: 'center' },
  pill: {
    height: theme.size.pill.height,
    paddingHorizontal: theme.size.pill.paddingHorizontal,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    borderWidth: theme.shape.stroke.thin,
    borderColor: theme.colors.line,
    borderRadius: theme.shape.radius.pill,
  },
  // The paused pill keeps its size: the accent covers the border too.
  paused: { backgroundColor: theme.colors.accent },
  time: { ...roleSized(theme.type.timer), color: theme.colors.text, fontVariant: ['tabular-nums'] },
  pausedTime: { color: theme.colors.onAccent },
  endedTime: { ...roleSized(theme.type.timer), color: theme.colors.textMuted, fontVariant: ['tabular-nums'] },
  dots: { flexDirection: 'row', gap: theme.size.dot.gap, paddingRight: theme.space.xs },
  dot: {
    width: theme.size.dot.size,
    height: theme.size.dot.size,
    borderRadius: theme.size.dot.size / 2,
    borderWidth: theme.shape.stroke.dot,
    overflow: 'hidden',
  },
  empty: { borderColor: theme.colors.textMuted },
  filled: { borderColor: theme.colors.danger, backgroundColor: theme.colors.danger },
}))
