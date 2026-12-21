import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Pressable, Text } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { comfortScale, maxScale } from '@/gameKit/utils/boardCamera.utils'
import { zoomHintStore } from '@/gameKit/zoomHintStore'
import { I18nProvider } from '@/i18n/components/I18nProvider'
import { ZoomableBoard, type ZoomableBoardProps } from './ZoomableBoard'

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

function renderBoard(props: Omit<ZoomableBoardProps, 'children'> & { children?: React.ReactNode }) {
  return render(
    <I18nProvider>
      <ZoomableBoard {...props}>{props.children ?? <Text testID="board-child">board</Text>}</ZoomableBoard>
    </I18nProvider>,
  )
}

function rerenderBoard(
  rerender: ReturnType<typeof render>['rerender'],
  props: Omit<ZoomableBoardProps, 'children'> & { children?: React.ReactNode },
) {
  rerender(
    <I18nProvider>
      <ZoomableBoard {...props}>{props.children ?? <Text testID="board-child">board</Text>}</ZoomableBoard>
    </I18nProvider>,
  )
}

function getGestures(): GestureConfig[] {
  const detector = screen.getAllByTestId('gesture-detector')[0]!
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

beforeEach(async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false)
  await zoomHintStore.set(false, { retrySave: true })
})

describe('ZoomableBoard', () => {
  it('renders children unchanged with no gesture detector or buttons when fitCell is 32 pt or larger', () => {
    renderBoard({ fitCell: 32, rows: 10, cols: 10, outer: 2 })
    expect(screen.getByTestId('board-child')).toBeTruthy()
    expect(screen.queryByTestId('gesture-detector')).toBeNull()
    expect(screen.queryByTestId('zoomable-board-fit')).toBeNull()
    expect(screen.queryByTestId('zoomable-board-focus-region')).toBeNull()
    expect(screen.queryByTestId('zoomable-board-hint')).toBeNull()
  })

  it('renders children unchanged before fitCell is measured', () => {
    renderBoard({ fitCell: 0, rows: 20, cols: 20, outer: 2 })
    expect(screen.getByTestId('board-child')).toBeTruthy()
    expect(screen.queryByTestId('gesture-detector')).toBeNull()
  })

  it('wraps the board in gestures when fitCell is under 32 pt', () => {
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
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
    renderBoard({
      fitCell: 17,
      rows: 20,
      cols: 20,
      outer: 2,
      children: (
        <Pressable testID="cell" onPress={onPress}>
          <Text>cell</Text>
        </Pressable>
      ),
    })
    fireEvent.press(screen.getByTestId('cell'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('double-taps from fit to comfort scale centred on the tap, and back to fit', async () => {
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    layoutViewport(358, 358)
    const doubleTap = getGestures().find((g) => g.kind === 'tap')!
    await act(async () => {
      doubleTap.onEnd?.({ x: 120, y: 100 })
    })
    expect(transformOf().scale).toBeCloseTo(comfortScale(17))
    await act(async () => {})
    expect(getGestures().find((g) => g.kind === 'pan' && g.maxPointers === 1)!.enabled).toBe(true)

    await act(async () => {
      getGestures()
        .find((g) => g.kind === 'tap')!
        .onEnd?.({ x: 120, y: 100 })
    })
    expect(transformOf().scale).toBe(1)
    expect(transformOf().translateX).toBe(0)
    expect(transformOf().translateY).toBe(0)
  })

  it('snaps pinch below 1.1 back to fit and keeps valid pinch zoom', async () => {
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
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
    const { rerender } = renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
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
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2 })
    const maxTx = (344 * 2 - 358) / 2
    expect(transformOf().translateX).toBeCloseTo(maxTx)
    expect(transformOf().translateY).toBeCloseTo(-maxTx)
  })

  it('auto-pans without changing scale when a non-tap selection is outside the view', async () => {
    const { rerender } = renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, selectedCell: 9 * 20 + 9 })
    layoutViewport(358, 358)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 2, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, selectedCell: 0, selectionFromTap: false })
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, selectedCell: 0, selectionFromTap: false })
    expect(transformOf().scale).toBeCloseTo(2)
    expect(transformOf().translateX).toBeGreaterThan(0)
    expect(transformOf().translateY).toBeGreaterThan(0)
  })

  it('does not auto-pan on a direct tap selection', async () => {
    const { rerender } = renderBoard({
      fitCell: 17,
      rows: 20,
      cols: 20,
      outer: 2,
      selectedCell: 9 * 20 + 9,
      selectionFromTap: true,
    })
    layoutViewport(358, 358)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 2, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, selectedCell: 0, selectionFromTap: true })
    expect(transformOf().translateX).toBeCloseTo(0)
    expect(transformOf().translateY).toBeCloseTo(0)
  })

  it('moves the camera to show highlighted cells outside the view', async () => {
    const { rerender } = renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, focusCells: null })
    layoutViewport(358, 358)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 3, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, focusCells: [0, 19], focusKey: 'hint-1' })
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, focusCells: [0, 19], focusKey: 'hint-1' })
    expect(transformOf().scale).toBeLessThan(3)
  })

  it('disables Focus region with no selection, toggles to the region and back, and Fit resets', async () => {
    const { rerender } = renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, selectedRegionCells: null })
    layoutViewport(358, 358)
    expect(screen.getByTestId('zoomable-board-focus-region').props.accessibilityState.disabled).toBe(true)
    expect(screen.getByTestId('zoomable-board-fit').props.accessibilityState.disabled).toBe(true)

    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, selectedRegionCells: [0, 1, 20, 21] })
    const focusButton = screen.getByTestId('zoomable-board-focus-region')
    expect(focusButton.props.accessibilityState.disabled).toBe(false)

    await act(async () => {
      fireEvent.press(focusButton)
    })
    expect(transformOf().scale).toBeCloseTo(maxScale(17))
    expect(screen.getByTestId('zoomable-board-focus-region').props.accessibilityLabel).toBe('Previous view')
    expect(screen.getByTestId('zoomable-board-fit').props.accessibilityState.disabled).toBe(false)

    await act(async () => {
      fireEvent.press(screen.getByTestId('zoomable-board-focus-region'))
    })
    expect(transformOf().scale).toBe(1)

    await act(async () => {
      fireEvent.press(screen.getByTestId('zoomable-board-focus-region'))
    })
    expect(transformOf().scale).toBeCloseTo(maxScale(17))

    await act(async () => {
      fireEvent.press(screen.getByTestId('zoomable-board-fit'))
    })
    expect(transformOf().scale).toBe(1)
  })

  it('makes camera moves instant when Reduce Motion is enabled', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
    const timingSpy = jest.spyOn(Reanimated, 'withTiming')
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, selectedRegionCells: [0, 1, 20, 21] })
    layoutViewport(358, 358)
    await act(async () => {})
    timingSpy.mockClear()
    await act(async () => {
      fireEvent.press(screen.getByTestId('zoomable-board-focus-region'))
    })
    await act(async () => {})
    const nonZeroCalls = timingSpy.mock.calls.filter(
      ([, config]) =>
        typeof config === 'object' && config !== null && 'duration' in config && (config.duration ?? 0) > 0,
    )
    expect(nonZeroCalls).toEqual([])
    expect(transformOf().scale).toBeCloseTo(maxScale(17))
  })

  it('shows the one-time Pinch to zoom hint until dismissed and persists the flag', async () => {
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    expect(screen.getByTestId('zoomable-board-hint')).toBeTruthy()
    expect(screen.getByText('Pinch to zoom')).toBeTruthy()

    await act(async () => {
      fireEvent.press(screen.getByTestId('zoomable-board-hint'))
    })
    expect(screen.queryByTestId('zoomable-board-hint')).toBeNull()
    expect(zoomHintStore.get()).toBe(true)
  })

  it('shows the minimap only when scale is above 1.15', async () => {
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    layoutViewport(358, 358)
    expect(screen.queryByTestId('zoomable-board-minimap')).toBeNull()

    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 1.12, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    await act(async () => {})
    expect(screen.queryByTestId('zoomable-board-minimap')).toBeNull()

    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 1.5, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    await act(async () => {})
    expect(screen.getByTestId('zoomable-board-minimap')).toBeTruthy()
  })
})
