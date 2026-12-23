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
  // The colour is in the target, so the blur of a see-through part does not show the sharp board through it.
  blurTarget: {
    position: 'absolute',
    right: 0,
    left: 0,
  },
  blurBackground: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.colors.background,
  },
  unclipped: {
    overflow: 'visible',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  fitPlace: {
    position: 'absolute',
    top: theme.space.xs,
    right: theme.space.xs,
  },
  fit: {
    width: theme.size.touch,
    height: theme.size.touch,
    borderRadius: theme.shape.radius.pill,
    borderWidth: theme.shape.stroke.thin,
    borderColor: theme.colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fitBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.colors.surface,
    opacity: 0.7,
  },
  fitPressed: {
    opacity: theme.opacity.pressed,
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
