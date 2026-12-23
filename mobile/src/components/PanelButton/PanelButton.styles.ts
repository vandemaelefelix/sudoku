import { StyleSheet } from 'react-native-unistyles'
import { roleSized, roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  button: {
    // A minimum, so that large Dynamic Type grows the button and does not clip its label.
    minHeight: 52,
    paddingHorizontal: theme.space.xl - theme.space.xs,
    paddingVertical: theme.space.xs,
    flexDirection: 'row',
    gap: theme.space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.components.button.radius,
  },
  grow: { flex: 1 },
  compact: { minHeight: theme.size.touch, paddingHorizontal: theme.space.sm },
  start: { justifyContent: 'flex-start', paddingHorizontal: theme.space.lg },
  between: { justifyContent: 'space-between', paddingHorizontal: theme.space.lg },
  primary: { backgroundColor: theme.components.button.primary },
  second: {
    backgroundColor: theme.components.button.second,
    borderWidth: theme.components.button.outlineWidth,
    borderColor: theme.components.button.outline,
  },
  text: {},
  labels: { flexShrink: 1, alignItems: 'center' },
  startLabels: { alignItems: 'flex-start' },
  betweenLabels: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Out of the flow, so the button keeps its size.
  busy: { position: 'absolute', left: 0, right: 0, bottom: theme.space.xs / 2, alignItems: 'center' },
  primaryText: { ...roleText(theme.type.button), textAlign: 'center', color: theme.components.button.onPrimary },
  secondText: { ...roleText(theme.type.button), textAlign: 'center', color: theme.colors.text },
  textText: { ...roleText(theme.type.button), textAlign: 'center', color: theme.colors.textMuted },
  primaryCaption: { ...roleSized(theme.type.caption), color: theme.components.button.onPrimary },
  secondCaption: { ...roleSized(theme.type.caption), color: theme.colors.textMuted },
}))
