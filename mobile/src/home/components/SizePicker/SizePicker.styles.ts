import { StyleSheet } from 'react-native-unistyles'
import { roleSized, roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: theme.colors.scrim },
  sheet: {
    width: '100%',
    maxWidth: theme.size.content,
    alignSelf: 'center',
    gap: theme.space.md,
    paddingTop: theme.space.xl,
    paddingHorizontal: theme.space.xl,
    borderTopLeftRadius: theme.components.panel.radius,
    borderTopRightRadius: theme.components.panel.radius,
    backgroundColor: theme.components.panel.fill,
    boxShadow: theme.elevation.sheet,
  },
  title: { ...roleText(theme.type.question), color: theme.colors.text },
  button: {
    minHeight: theme.size.touch,
    justifyContent: 'center',
    paddingHorizontal: theme.space.lg,
    paddingVertical: theme.space.md,
    borderRadius: theme.components.button.radius,
    borderWidth: theme.components.button.outlineWidth,
    borderColor: theme.components.button.outline,
    backgroundColor: theme.colors.surface,
  },
  label: { ...roleSized(theme.type.button), color: theme.colors.text },
  busy: {
    minHeight: theme.size.touch,
    flexDirection: 'row',
    gap: theme.space.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancel: { minHeight: theme.size.touch, justifyContent: 'center', alignItems: 'center' },
  cancelLabel: { ...roleSized(theme.type.caption), color: theme.colors.textMuted },
}))
