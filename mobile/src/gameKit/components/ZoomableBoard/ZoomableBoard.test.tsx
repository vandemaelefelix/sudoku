import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Pressable, Text } from 'react-native'
import { comfortScale } from '@/gameKit/utils/boardCamera.utils'
import { ZoomableBoard } from './ZoomableBoard'

type GestureConfig = {
  kind: string
  numberOfTaps?: number
  minPointers?: number
  maxPointers?: number
  minDistance?: number
  enabled?: boolean
  onBegin?: (event: Record<string, number>) => void
  onUpdate?: (event: Record<string, number>) => void
  onEnd?: (event?: Record<string, number>) => void
}

function getGestures(): GestureConfig[] {
  const detector = screen.getByTestId('gesture-detector')
  const builders = detector.props.gesture.gestures as { config: GestureConfig }[]
  return builders.map((builder) => builder.config)
}

function layoutViewport(width = 358, height = 358) {
  fireEvent(screen.getByTestId('zoomable-board-viewport'), 'layout', {
    nativeEvent: { layout: { width, height } },
  })
}

function transformOf() {
  const view = screen.getByTestId('zoomable-board-transform')
  const styles = Array.isArray(view.props.style) ? Object.assign({}, ...view.props.style) : view.props.style
  const entries = styles.transform as Record<string, number>[]
  return Object.assign({}, ...entries) as { scale: number; translateX: number; translateY: number }
}

describe('ZoomableBoard', () => {
  it('renders children unchanged with no gesture detector when fitCell is 32 pt or larger', () => {
    render(
      <ZoomableBoard fitCell={32} rows={10} cols={10} outer={2}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    expect(screen.getByTestId('board-child')).toBeTruthy()
    expect(screen.queryByTestId('gesture-detector')).toBeNull()
    expect(screen.queryByTestId('zoomable-board-viewport')).toBeNull()
  })

  it('renders children unchanged before fitCell is measured', () => {
    render(
      <ZoomableBoard fitCell={0} rows={20} cols={20} outer={2}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    expect(screen.getByTestId('board-child')).toBeTruthy()
    expect(screen.queryByTestId('gesture-detector')).toBeNull()
  })

  it('wraps the board in gestures when fitCell is under 32 pt', () => {
    render(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    expect(screen.getByTestId('gesture-detector')).toBeTruthy()
    const gestures = getGestures()
    const doubleTap = gestures.find((g) => g.kind === 'tap')!
    const pinch = gestures.find((g) => g.kind === 'pinch')!
    const twoFingerPan = gestures.find((g) => g.kind === 'pan' && g.minPointers === 2)!
    const oneFingerPan = gestures.find((g) => g.kind === 'pan' && g.maxPointers === 1)!
    expect(doubleTap.numberOfTaps).toBe(2)
    expect(pinch).toBeTruthy()
    expect(twoFingerPan).toBeTruthy()
    expect(oneFingerPan.enabled).toBe(false)
  })

  it('lets a child Pressable select at once without waiting for double-tap', () => {
    const onPress = jest.fn()
    render(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2}>
        <Pressable testID="cell" onPress={onPress}>
          <Text>cell</Text>
        </Pressable>
      </ZoomableBoard>,
    )
    fireEvent.press(screen.getByTestId('cell'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('double-taps from fit to comfort scale centred on the tap, and back to fit', async () => {
    render(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    layoutViewport(358, 358)
    const doubleTap = getGestures().find((g) => g.kind === 'tap')!
    await act(async () => {
      doubleTap.onEnd?.({ x: 120, y: 100 })
    })
    expect(transformOf().scale).toBeCloseTo(comfortScale(17))
    // Wait for scheduleOnRN microtask to enable one-finger pan.
    await act(async () => {})
    const oneFingerPan = getGestures().find((g) => g.kind === 'pan' && g.maxPointers === 1)!
    expect(oneFingerPan.enabled).toBe(true)

    const doubleTapAgain = getGestures().find((g) => g.kind === 'tap')!
    await act(async () => {
      doubleTapAgain.onEnd?.({ x: 120, y: 100 })
    })
    expect(transformOf().scale).toBe(1)
    expect(transformOf().translateX).toBe(0)
    expect(transformOf().translateY).toBe(0)
  })

  it('snaps pinch below 1.1 back to fit and keeps valid pinch zoom', async () => {
    render(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    layoutViewport(358, 358)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 1.05, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    expect(transformOf().scale).toBe(1)

    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 2, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    expect(transformOf().scale).toBeCloseTo(2)
  })

  it('pans with two fingers and one finger when zoomed, clamping to bounds', async () => {
    const { rerender } = render(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    layoutViewport(358, 358)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 2, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    await act(async () => {})
    const oneFingerPan = getGestures().find((g) => g.kind === 'pan' && g.maxPointers === 1)!
    await act(async () => {
      oneFingerPan.onBegin?.({})
      oneFingerPan.onUpdate?.({ translationX: 500, translationY: -500 })
      oneFingerPan.onEnd?.()
    })
    // Reanimated's Jest mock evaluates useAnimatedStyle only during render.
    rerender(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    const maxTx = (344 * 2 - 358) / 2
    expect(transformOf().translateX).toBeCloseTo(maxTx)
    expect(transformOf().translateY).toBeCloseTo(-maxTx)
  })

  it('auto-pans without changing scale when a non-tap selection is outside the view', async () => {
    const { rerender } = render(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2} selectedCell={9 * 20 + 9}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    layoutViewport(358, 358)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 2, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    rerender(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2} selectedCell={0} selectionFromTap={false}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    // Reanimated's Jest mock evaluates useAnimatedStyle only during render, after useEffect updated the values.
    rerender(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2} selectedCell={0} selectionFromTap={false}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    expect(transformOf().scale).toBeCloseTo(2)
    expect(transformOf().translateX).toBeGreaterThan(0)
    expect(transformOf().translateY).toBeGreaterThan(0)
  })

  it('does not auto-pan on a direct tap selection', async () => {
    const { rerender } = render(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2} selectedCell={9 * 20 + 9} selectionFromTap>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    layoutViewport(358, 358)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 2, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    rerender(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2} selectedCell={0} selectionFromTap>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    expect(transformOf().translateX).toBeCloseTo(0)
    expect(transformOf().translateY).toBeCloseTo(0)
  })

  it('moves the camera to show highlighted cells outside the view', async () => {
    const { rerender } = render(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2} focusCells={null}>
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    layoutViewport(358, 358)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 3, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    rerender(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2} focusCells={[0, 19]} focusKey="hint-1">
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    rerender(
      <ZoomableBoard fitCell={17} rows={20} cols={20} outer={2} focusCells={[0, 19]} focusKey="hint-1">
        <Text testID="board-child">board</Text>
      </ZoomableBoard>,
    )
    expect(transformOf().scale).toBeLessThan(3)
  })
})
