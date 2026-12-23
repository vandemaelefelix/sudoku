import { StyleSheet } from 'react-native-unistyles'
import { roleText } from '@/theme/typography'

export const styles = StyleSheet.create((theme) => ({
  kinds: {
    flexDirection: 'row',
    gap: 3,
    padding: 3,
    borderWidth: theme.shape.stroke.thin,
    borderStyle: 'dashed',
    borderColor: theme.colors.textMuted,
    borderRadius: theme.components.panel.keyRadius,
  },
  kind: {
    flex: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Math.max(0, theme.components.panel.keyRadius - 3),
  },
  kindOn: { backgroundColor: theme.components.button.primary },
  kindText: { ...roleText(theme.type.label), fontSize: 12, color: theme.colors.textMuted },
  kindTextOn: { color: theme.components.button.onPrimary },
}))
