import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Pressable, StyleSheet, Text } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { BOARD_PAN_SLACK_PT, CONTROLS_FADE_DELAY_MS } from '@/gameKit/constants/boardCamera.constants'
import { comfortScale } from '@/gameKit/utils/boardCamera.utils'
import { SelectionFill, TapMark } from '@/gameKit/components/TapMark'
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
  onStart?: (event: Record<string, number>) => void
  onUpdate?: (event: Record<string, number>) => void
  onEnd?: (event?: Record<string, number>, success?: boolean) => void
  onFinalize?: () => void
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

/** A two-finger pinch from scale 1 to factor, around one still point. */
async function pinchTo(factor: number) {
  const pinch = getGestures().find((g) => g.kind === 'pinch')!
  const at = { focalX: 179, focalY: 179, numberOfPointers: 2 }
  await act(async () => {
    pinch.onBegin?.(at)
    pinch.onStart?.({ ...at, scale: 1 })
    pinch.onUpdate?.({ ...at, scale: factor })
    pinch.onEnd?.()
    pinch.onFinalize?.()
  })
  await act(async () => {})
}

// The minimap is hidden from screen readers.
const HIDDEN = { includeHiddenElements: true }

function findGesture(kind: string) {
  return getGestures().find((g) => g.kind === kind)!
}

function contentPointerEvents() {
  return screen.getByTestId('zoomable-board-transform').props.pointerEvents as string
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

    await pinchTo(comfortScale(17))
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

  it('zooms to the area under a tap while the cells are too small, and selects the cell', async () => {
    const areaOf = jest.fn(() => [210, 211, 230, 231])
    const onTapCell = jest.fn()
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, areaOf, onTapCell })
    layoutViewport(358, 358)
    await act(async () => {
      getGestures()
        .find((g) => g.kind === 'tap')!
        .onEnd?.({ x: 179, y: 179 }, true)
    })
    expect(areaOf).toHaveBeenCalledWith(210)
    expect(onTapCell).toHaveBeenCalledWith(210)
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

    await pinchTo(comfortScale(17))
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
    await pinchTo(1.05)
    expect(transformOf().scale).toBe(1)

    await pinchTo(2)
    expect(transformOf().scale).toBeCloseTo(2)
  })

  it('pans with two fingers and one finger when zoomed, clamping to bounds', async () => {
    const { rerender } = renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    layoutViewport(358, 358)
    await pinchTo(2)
    await act(async () => {})
    const oneFingerPan = getGestures().find((g) => g.kind === 'pan' && g.maxPointers === 1)!
    await act(async () => {
      oneFingerPan.onBegin?.({})
      oneFingerPan.onStart?.({})
      oneFingerPan.onUpdate?.({ translationX: 500, translationY: -500 })
      oneFingerPan.onEnd?.()
    })
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2 })
    // The overflow, and the slack past the frame.
    const maxTx = (344 * 2 - 358) / 2 + BOARD_PAN_SLACK_PT
    expect(transformOf().translateX).toBeCloseTo(maxTx)
    expect(transformOf().translateY).toBeCloseTo(-maxTx)
  })

  it('auto-pans without changing scale when a non-tap selection is outside the view', async () => {
    const { rerender } = renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, selectedCell: 9 * 20 + 9 })
    layoutViewport(358, 358)
    await pinchTo(2)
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
    await pinchTo(2)
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, selectedCell: 0, selectionFromTap: true })
    expect(transformOf().translateX).toBeCloseTo(0)
    expect(transformOf().translateY).toBeCloseTo(0)
  })

  it('moves the camera to show highlighted cells outside the view', async () => {
    const { rerender } = renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, focusCells: null })
    layoutViewport(358, 358)
    await pinchTo(3)
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, focusCells: [0, 19], focusKey: 'hint-1' })
    rerenderBoard(rerender, { fitCell: 17, rows: 20, cols: 20, outer: 2, focusCells: [0, 19], focusKey: 'hint-1' })
    expect(transformOf().scale).toBeLessThan(3)
  })

  it('shows the Fit icon only while zoomed, and Fit returns the board to scale 1', async () => {
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    layoutViewport(358, 358)
    expect(screen.queryByTestId('zoomable-board-fit')).toBeNull()

    await pinchTo(2)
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
    expect(screen.queryByTestId('zoomable-board-minimap', HIDDEN)).toBeNull()

    await pinchTo(1.12)
    await act(async () => {})
    expect(screen.queryByTestId('zoomable-board-minimap', HIDDEN)).toBeNull()

    await pinchTo(1.5)
    await act(async () => {})
    expect(screen.getByTestId('zoomable-board-minimap', HIDDEN)).toBeTruthy()
  })

  it('moves the board with the fingers, and holds it still when one of them lifts', async () => {
    const props = { fitCell: 17, rows: 20, cols: 20, outer: 2 }
    const { rerender } = renderBoard(props)
    layoutViewport(358, 358)
    await pinchTo(2)
    const pinch = getGestures().find((g) => g.kind === 'pinch')!
    const two = { scale: 1, focalX: 179, focalY: 179, numberOfPointers: 2 }
    await act(async () => {
      pinch.onStart?.(two)
      pinch.onUpdate?.({ ...two, focalX: 199 })
      // One finger lifts: the focal point jumps to the other one.
      pinch.onUpdate?.({ ...two, focalX: 300, numberOfPointers: 1 })
      pinch.onUpdate?.({ ...two, focalX: 310, numberOfPointers: 1 })
      pinch.onEnd?.()
    })
    await act(async () => {})
    // The mock reads the animated style in a render.
    rerenderBoard(rerender, props)
    expect(transformOf().translateX).toBeCloseTo(20)
    expect(transformOf().scale).toBeCloseTo(2)
  })

  it('pans a board that a view covers, also a tapped cell and a board that is not zoomable', async () => {
    const props = { fitCell: 35, rows: 10, cols: 10, outer: 2, bottomInset: 0 }
    const { rerender } = renderBoard(props)
    layoutViewport(358, 358)
    await act(async () => {})
    expect(getGestures().find((g) => g.kind === 'pan')!.enabled).toBe(false)
    expect(getGestures().find((g) => g.kind === 'pinch')!.enabled).toBe(false)
    expect(screen.queryByTestId('zoomable-board-hint')).toBeNull()

    const covered = { ...props, bottomInset: 150, selectedCell: 99, selectionFromTap: true }
    rerenderBoard(rerender, covered)
    await act(async () => {})
    rerenderBoard(rerender, covered)
    expect(getGestures().find((g) => g.kind === 'pan')!.enabled).toBe(true)
    // The frame of the last row ends above the covering view, with the slack.
    expect(transformOf().translateY).toBeCloseTo(208 - 179 - 177 - BOARD_PAN_SLACK_PT, 0)
  })

  it('fades the controls out after the camera rests, and a faded Fit icon takes no touch', async () => {
    const reaction = jest.mocked(Reanimated.useAnimatedReaction)
    // The spy comes before render: the worklet captures withDelay when it is created.
    const delaySpy = jest.spyOn(Reanimated, 'withDelay')
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    layoutViewport(358, 358)
    await pinchTo(2)
    const move = reaction.mock.calls.at(-1)![1] as (now: string, previous: string | null) => void
    await act(async () => {
      move('2 0 0', null)
    })
    await act(async () => {})
    expect(delaySpy).toHaveBeenCalledWith(CONTROLS_FADE_DELAY_MS, expect.anything(), expect.anything())
    expect(screen.getByTestId('zoomable-board-fit-place').props.pointerEvents).toBe('none')
  })

  it('keeps the Fit icon while a screen reader is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    layoutViewport(358, 358)
    await pinchTo(2)
    const move = jest.mocked(Reanimated.useAnimatedReaction).mock.calls.at(-1)![1] as (
      now: string,
      previous: string | null,
    ) => void
    await act(async () => {
      move('2 0 0', null)
    })
    await act(async () => {})
    expect(screen.getByTestId('zoomable-board-fit-place').props.pointerEvents).toBe('auto')
  })

  it('shows the controls for a pan but not for a tap, and does not fade them while the pan lasts', async () => {
    // The spy comes before render: the worklet captures withDelay when it is created.
    const delaySpy = jest.spyOn(Reanimated, 'withDelay')
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2 })
    layoutViewport(358, 358)
    await pinchTo(2)
    const [prepare, react] = jest.mocked(Reanimated.useAnimatedReaction).mock.calls.at(-1)! as unknown as [
      () => string,
      (now: string, previous: string | null) => void,
    ]
    const before = prepare()
    delaySpy.mockClear()
    const pan = getGestures().find((g) => g.kind === 'pan')!
    const tap = findGesture('tap')
    await act(async () => {
      tap.onBegin?.({})
      pan.onBegin?.({})
      react(prepare(), before)
    })
    // A touch that is no pan yet leaves the controls as they are.
    expect(prepare()).toBe(before)
    await act(async () => {
      pan.onStart?.({})
      react(prepare(), before)
    })
    expect(prepare()).not.toBe(before)
    expect(delaySpy).not.toHaveBeenCalled()
    await act(async () => {
      pan.onFinalize?.()
      react(prepare(), before)
    })
    expect(delaySpy).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['below the tap size', 1.5],
    ['at the tap size', comfortScale(17)],
  ])('takes the touch that stops a fling as no tap, %s', async (_name, factor) => {
    // A glide that does not end by itself. The spies come before render, as the worklet captures them.
    const decaySpy = jest.spyOn(Reanimated, 'withDecay').mockImplementation(() => 0)
    const springSpy = jest.spyOn(Reanimated, 'withSpring').mockImplementation(() => 0)
    const onTapCell = jest.fn()
    renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, onTapCell })
    layoutViewport(358, 358)
    await pinchTo(factor)
    const atRest = contentPointerEvents()
    await act(async () => {
      findGesture('pan').onBegin?.({})
      findGesture('pan').onStart?.({})
      findGesture('pan').onEnd?.({ velocityX: 500, velocityY: 500 }, true)
      findGesture('pan').onFinalize?.()
    })
    await act(async () => {})
    // No cell Pressable can take the touch while the board flings.
    expect(contentPointerEvents()).toBe('none')

    await act(async () => {
      findGesture('tap').onBegin?.({})
      findGesture('pan').onBegin?.({})
      // The touch stops the glide, so both axes report their end.
      decaySpy.mock.calls.forEach(([, done]) => done?.(false))
      springSpy.mock.calls.forEach(([, , done]) => done?.(false))
      findGesture('tap').onEnd?.({ x: 179, y: 179 }, true)
      findGesture('tap').onFinalize?.()
      findGesture('pan').onFinalize?.()
    })
    await act(async () => {})
    expect(onTapCell).not.toHaveBeenCalled()
    expect(contentPointerEvents()).toBe(atRest)

    await act(async () => {
      findGesture('tap').onBegin?.({})
      findGesture('tap').onEnd?.({ x: 179, y: 179 }, true)
      findGesture('tap').onFinalize?.()
    })
    expect(onTapCell).toHaveBeenCalledTimes(atRest === 'none' ? 1 : 0)
    decaySpy.mockRestore()
    springSpy.mockRestore()
  })
})

it('reaches over the side padding of the screen, without side fades', () => {
  renderBoard({ fitCell: 17, rows: 20, cols: 20, outer: 2, bleed: 20 })
  expect(StyleSheet.flatten(screen.getByTestId('zoomable-board').props.style).marginHorizontal).toBe(-20)
  expect(screen.queryByTestId('board-edge-fade-left')).toBeNull()
  expect(screen.getByTestId('board-edge-fade-top')).toBeTruthy()
})

const tapMark = () => <TapMark cols={20} cellSize={17} outer={2} />
const oldSelection = () => <SelectionFill cell={210} testID="old-selection" style={null} />
const markPlace = () => StyleSheet.flatten(screen.getByTestId('board-tap-mark').props.style).transform

it('moves the mark to a tapped cell at once, but not to the selected cell', () => {
  const props = { fitCell: 17, rows: 20, cols: 20, outer: 2, selectedCell: 210, marksTaps: true }
  const { rerender } = renderBoard({ ...props, children: tapMark() })
  layoutViewport()
  const tapAt = (x: number, y: number) => {
    act(() => findGesture('tap').onEnd?.({ x, y }, true))
    rerenderBoard(rerender, { ...props, children: tapMark() })
  }
  // The centre of the viewport is cell 210, which is selected.
  tapAt(179, 179)
  expect(markPlace()).toEqual([{ translateX: 2 }, { translateY: 2 }])
  // One cell to the right of it.
  tapAt(196, 179)
  expect(markPlace()).toEqual([{ translateX: 2 + 11 * 17 }, { translateY: 2 + 10 * 17 }])
})

it('hides the minimap for a tap behind it, until the next pan', async () => {
  const props = { fitCell: 17, rows: 20, cols: 20, outer: 2 }
  const { rerender } = renderBoard(props)
  layoutViewport(358, 358)
  await pinchTo(2)
  const opacity = () => {
    rerenderBoard(rerender, props)
    return StyleSheet.flatten(screen.getByTestId('zoomable-board-minimap', { includeHiddenElements: true }).props.style)
      .opacity
  }
  act(() => findGesture('tap').onBegin?.({ x: 340, y: 340 }))
  expect(opacity()).toBe(0)
  act(() => findGesture('pan').onStart?.({}))
  expect(opacity()).not.toBe(0)
})

const opacityOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style).opacity

it('hides the old selection as soon as a tap marks another cell', () => {
  const props = { fitCell: 17, rows: 20, cols: 20, outer: 2, selectedCell: 210, marksTaps: true }
  // A new element for each render: the Jest stand-in of Reanimated reads a shared value when a component renders.
  const { rerender } = renderBoard({ ...props, children: oldSelection() })
  layoutViewport()
  expect(opacityOf('old-selection')).toBe(1)
  // The stand-in of Reanimated ends a delay at once. This one keeps the value from before the delay.
  const delay = jest.spyOn(Reanimated, 'withDelay').mockReturnValue(210)
  act(() => findGesture('tap').onEnd?.({ x: 196, y: 179 }, true))
  rerenderBoard(rerender, { ...props, children: oldSelection() })
  expect(opacityOf('old-selection')).toBe(0)
  delay.mockRestore()
})

describe('ZoomableBoard with a blur', () => {
  const board = { fitCell: 17, rows: 20, cols: 20, outer: 2 }

  it('replaces the edge fade with a cover above and below the viewport', () => {
    renderBoard({ ...board, blurred: true })
    layoutViewport()
    expect(screen.getByTestId('board-blur-top')).toBeTruthy()
    expect(screen.getByTestId('board-blur-bottom')).toBeTruthy()
    expect(screen.queryByTestId('board-edge-fade-top')).toBeNull()
    expect(StyleSheet.flatten(screen.getByTestId('zoomable-board-viewport').props.style).overflow).toBe('visible')
  })

  it('keeps the fade and clips the board without a blur', () => {
    renderBoard(board)
    layoutViewport()
    expect(screen.queryByTestId('board-blur-top')).toBeNull()
    expect(screen.getByTestId('board-edge-fade-top')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('zoomable-board-viewport').props.style).overflow).toBe('hidden')
  })
})
