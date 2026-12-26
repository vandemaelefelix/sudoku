import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Text, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { scheduleOnRN } from 'react-native-worklets'
import { easeIn, easeOut } from '@/utils/motion.utils'
import { styles } from './BottomSheet.styles'
import { SheetFrame, type SheetFrameProps } from './SheetFrame'

type BottomSheetProps = Pick<SheetFrameProps, 'title' | 'subtitle' | 'testID' | 'backdropTestID' | 'children'> & {
  visible: boolean
  /** A tap outside, the escape gesture and the back button. Without it, the player must answer. */
  onClose?: (() => void) | undefined
  /** Runs when the sheet is gone. */
  onClosed?: (() => void) | undefined
  /** False when another modal opens at once: iOS does not show it while this one is still up. */
  animateClose?: boolean | undefined
}

function noop(): void {}

/** The one bottom sheet of the app, as a modal. It stays until it has moved down again. */
export function BottomSheet({ visible, onClosed, animateClose = true, onClose, ...frame }: BottomSheetProps) {
  const [mounted, setMounted] = useState(visible)
  if (visible && !mounted) setMounted(true)
  if (!visible && mounted && !animateClose) setMounted(false)
  const closed = useCallback(() => {
    setMounted(false)
    onClosed?.()
  }, [onClosed])
  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose ?? noop}>
      {mounted && <Layer {...frame} visible={visible} onClose={onClose} onClosed={closed} />}
    </Modal>
  )
}

type LayerProps = Omit<BottomSheetProps, 'animateClose' | 'onClosed'> & { onClosed(): void }

function Layer({ visible, onClose, onClosed, ...frame }: LayerProps) {
  const { theme } = useUnistyles()
  const reduceMotion = useReducedMotion()
  const rise = useSharedValue(reduceMotion ? 0 : 1)
  const title = useRef<Text>(null)
  const focusTitle = useCallback(() => {
    if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus')
  }, [])
  // The caller passes a new callback on each render. The animation must not start again for it.
  const done = useRef(onClosed)
  useEffect(() => {
    done.current = onClosed
  }, [onClosed])
  const finish = useCallback(() => done.current(), [])
  const { medium, short } = theme.motion
  useEffect(() => {
    if (reduceMotion) {
      rise.set(0)
      if (visible) focusTitle()
      else finish()
      return
    }
    rise.set(
      withTiming(
        visible ? 0 : 1,
        { duration: visible ? medium : short, easing: visible ? easeOut : easeIn },
        (finished) => {
          if (finished) scheduleOnRN(visible ? focusTitle : finish)
        },
      ),
    )
  }, [visible, reduceMotion, rise, medium, short, focusTitle, finish])
  return (
    // On Android a Modal is its own window, so GestureHandlerRootView must wrap the sheet for Pan gestures.
    <GestureHandlerRootView style={styles.fill}>
      <View pointerEvents={visible ? 'auto' : 'none'} style={styles.fill}>
        <KeyboardAvoidingView behavior="padding" style={styles.fill}>
          <Keep live={visible}>
            <SheetFrame {...frame} rise={rise} titleRef={title} onDismiss={onClose} />
          </Keep>
        </KeyboardAvoidingView>
      </View>
    </GestureHandlerRootView>
  )
}

/** Holds the last content while the sheet closes: the caller has often dropped it by then. */
const Keep = memo(
  function Keep({ children }: { live: boolean; children: ReactNode }) {
    return children
  },
  (_, next) => !next.live,
)
