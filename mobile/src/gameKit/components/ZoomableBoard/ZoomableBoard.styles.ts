import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  root: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewportWrap: {
    flex: 1,
    width: '100%',
  },
  viewport: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.sm,
    paddingTop: theme.space.xs,
  },
  button: {
    minHeight: theme.size.touch,
    minWidth: theme.size.touch,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.shape.radius.pill,
    borderWidth: theme.shape.stroke.thin,
    borderColor: theme.colors.lineStrong,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accent,
  },
  buttonDisabled: {
    opacity: theme.opacity.disabled,
  },
  buttonPressed: {
    opacity: theme.opacity.pressed,
  },
  buttonLabel: {
    fontFamily: theme.type.button.family,
    fontWeight: theme.type.button.weight,
    fontSize: theme.type.caption.scale,
    color: theme.colors.text,
  },
  buttonLabelActive: {
    color: theme.colors.accent,
  },
  hint: {
    position: 'absolute',
    top: theme.space.xs,
    alignSelf: 'center',
    minHeight: theme.size.touch,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.shape.radius.pill,
    backgroundColor: theme.colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintText: {
    fontFamily: theme.type.label.family,
    fontWeight: theme.type.label.weight,
    fontSize: theme.type.caption.scale,
    color: theme.colors.background,
  },
}))
