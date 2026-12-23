import { StyleSheet, View } from 'react-native'
import { type ComposedGesture, GestureDetector } from 'react-native-gesture-handler'
import type { FocusPoint } from '@/scan/hooks/useScanCamera'
import { styles } from './CameraTouchLayer.styles'

/**
 * The touch surface over the camera preview, with the focus ring at the tapped point. It covers the same area as the
 * Camera, so a touch point is a point of the preview. Put it below the buttons.
 */
export function CameraTouchLayer({ gesture, focus }: { gesture: ComposedGesture; focus: FocusPoint | null }) {
  return (
    <>
      <GestureDetector gesture={gesture}>
        <View testID="camera-touch" style={StyleSheet.absoluteFill} />
      </GestureDetector>
      {focus !== null && (
        <View
          key={focus.id}
          testID="focus-ring"
          pointerEvents="none"
          style={[styles.ring, { left: focus.x, top: focus.y }]}
        />
      )}
    </>
  )
}
