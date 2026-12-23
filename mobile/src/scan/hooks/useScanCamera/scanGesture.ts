import { Gesture } from 'react-native-gesture-handler'

type Handlers = {
  onPinchStart: () => void
  /** scale: relative to the start of the pinch. */
  onPinch: (scale: number) => void
  /** x, y: view points. */
  onTap: (x: number, y: number) => void
}

/** A pinch or a tap, both on the JS thread: the camera controller takes its calls there. */
export function scanGesture({ onPinchStart, onPinch, onTap }: Handlers) {
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onStart(() => onPinchStart())
    .onUpdate((event) => onPinch(event.scale))
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((event, success) => {
      if (success) onTap(event.x, event.y)
    })
  return Gesture.Race(pinch, tap)
}
