import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Pressable, Text } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { comfortScale } from '@/gameKit/utils/boardCamera.utils'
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
  onEnd?: (event?: Record<string, number>, success?: boolean) => void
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
  it('renders children unchanged with no gesture detector or Fit icon when fitCell is 32 pt or larger', () => {
    renderBoard({ fitCell: 32, rows: 10, cols: 10, outer: 2 })
    expect(screen.getByTestId('board-child')).toBeTruthy()
    expect(screen.queryByTestId('gesture-detector')).toBeNull()
    expect(screen.queryByTestId('zoomable-board-fit')).toBeNull()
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
    expect(gestures.find((g) => g.kind === 'tap')).toBeTruthy()
    expect(gestures.find((g) => g.kind === 'pinch')).toBeTruthy()
    expect(gestures.filter((g) => g.kind === 'pan')).toHaveLength(1)
    expect(gestures.find((g) => g.kind === 'pan')!.enabled).toBe(false)
  })

  it('gives the board no touch while the cells are too small, and gives it back at the comfort zoom', async () => {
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
    layoutViewport(358, 358)
    expect(screen.getByTestId('zoomable-board-transform').props.pointerEvents).toBe('none')

    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: comfortScale(17), focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    await act(async () => {})
    expect(screen.getByTestId('zoomable-board-transform').props.pointerEvents).toBe('auto')
    fireEvent.press(screen.getByTestId('cell'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('keeps the overlay touchable while the cells are too small to tap', () => {
    const onResume = jest.fn()
    renderBoard({
      fitCell: 17,
      rows: 20,
      cols: 20,
      outer: 2,
      overlay: (
        <Pressable testID="overlay" onPress={onResume}>
          <Text>paused</Text>
        </Pressable>
      ),
    })
    expect(screen.getByTestId('zoomable-board-transform').props.pointerEvents).toBe('none')
    fireEvent.press(screen.getByTestId('overlay'))
    expect(onResume).toHaveBeenCalledTimes(1)
  })

  it('zooms to the area under a tap while the cells are too small, and selects no cell', async () => {
    const areaOf = jest.fn(() => [210, 211, 230, 231])
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, areaOf })
    layoutViewport(358, 358)
    await act(async () => {
      getGestures()
        .find((g) => g.kind === 'tap')!
        .onEnd?.({ x: 179, y: 179 }, true)
    })
    expect(areaOf).toHaveBeenCalledWith(210)
    expect(transformOf().scale).toBeGreaterThanOrEqual(comfortScale(17))
    await act(async () => {})
    expect(getGestures().find((g) => g.kind === 'pan')!.enabled).toBe(true)
  })

  it('ignores a tap on the frame, a failed tap, and a tap once the cells are big enough', async () => {
    const areaOf = jest.fn(() => [210])
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, areaOf })
    layoutViewport(358, 358)
    await act(async () => {
      const tap = getGestures().find((g) => g.kind === 'tap')!
      tap.onEnd?.({ x: 3, y: 3 }, true)
      tap.onEnd?.({ x: 179, y: 179 }, false)
    })
    expect(areaOf).not.toHaveBeenCalled()
    expect(transformOf().scale).toBe(1)

    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: comfortScale(17), focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    await act(async () => {})
    const before = transformOf()
    await act(async () => {
      getGestures()
        .find((g) => g.kind === 'tap')!
        .onEnd?.({ x: 179, y: 179 }, true)
    })
    expect(areaOf).not.toHaveBeenCalled()
    expect(transformOf()).toEqual(before)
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

  it('shows the Fit icon only while zoomed, and Fit returns the board to scale 1', async () => {
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    layoutViewport(358, 358)
    expect(screen.queryByTestId('zoomable-board-fit')).toBeNull()

    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    await act(async () => {
      pinch.onBegin?.({ focalX: 179, focalY: 179 })
      pinch.onUpdate?.({ scale: 2, focalX: 179, focalY: 179 })
      pinch.onEnd?.()
    })
    await act(async () => {})
    expect(screen.getByTestId('zoomable-board-fit').props.accessibilityLabel).toBe('Show the whole board')

    await act(async () => {
      fireEvent.press(screen.getByTestId('zoomable-board-fit'))
    })
    await act(async () => {})
    expect(transformOf().scale).toBe(1)
    expect(screen.queryByTestId('zoomable-board-fit')).toBeNull()
  })

  it('makes camera moves instant when Reduce Motion is enabled', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
    const timingSpy = jest.spyOn(Reanimated, 'withTiming')
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, areaOf: () => [210, 211, 230, 231] })
    layoutViewport(358, 358)
    await act(async () => {})
    timingSpy.mockClear()
    await act(async () => {
      getGestures()
        .find((g) => g.kind === 'tap')!
        .onEnd?.({ x: 179, y: 179 }, true)
    })
    await act(async () => {})
    const nonZeroCalls = timingSpy.mock.calls.filter(
      ([, config]) =>
        typeof config === 'object' && config !== null && 'duration' in config && (config.duration ?? 0) > 0,
    )
    expect(nonZeroCalls).toEqual([])
    expect(transformOf().scale).toBeGreaterThanOrEqual(comfortScale(17))
  })

  it('shows the one-time zoom hint until dismissed and persists the flag', async () => {
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    expect(screen.getByTestId('zoomable-board-hint')).toBeTruthy()
    expect(screen.getByText('Tap an area to zoom in')).toBeTruthy()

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
