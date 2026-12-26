import { StyleSheet } from 'react-native-unistyles'
import { roleSized } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  body: { gap: theme.space.md },
  // It keeps the room of a message that does not show yet.
  reserved: { opacity: 0 },
  sizeSection: { alignItems: 'center', gap: theme.space.xs },
  // The two steppers sit at the edges of the sheet, so each thumb has its own.
  sizeRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: theme.space.xs },
  // Square and outlined, as the second button of the theme.
  step: {
    width: theme.size.touch,
    height: theme.size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.components.button.radius,
    borderWidth: theme.components.button.outlineWidth,
    borderColor: theme.components.button.outline,
    backgroundColor: theme.components.button.second,
  },
  stepDisabled: { opacity: theme.opacity.disabled },
  value: { width: theme.size.touch, minHeight: theme.size.touch, alignItems: 'center', justifyContent: 'center' },
  valueText: { ...roleSized(theme.type.title), color: theme.colors.text, fontVariant: ['tabular-nums'] },
  times: { ...roleSized(theme.type.title), color: theme.colors.textMuted },
  // The same room as the number, so the steppers do not move when typing starts.
  sizeInput: {
    ...roleSized(theme.type.button),
    width: theme.size.touch,
    minHeight: theme.size.touch,
    padding: 0,
    textAlign: 'center',
    borderRadius: theme.components.button.radius,
    borderWidth: theme.components.button.outlineWidth,
    borderColor: theme.components.button.outline,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
  },
  sizeError: { ...roleSized(theme.type.caption), color: theme.colors.danger },
  errorBox: {
    padding: theme.space.md,
    backgroundColor: theme.colors.dangerSurface,
  },
  errorText: { ...roleSized(theme.type.caption), color: theme.colors.danger },
}))
