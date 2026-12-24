import { act, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import * as Reanimated from 'react-native-reanimated'
import { growAreas } from '@/home/utils/areaPreview.utils'
import { cellSide, halfFor } from '@/home/utils/boardPreview.utils'
import { playHaptic } from '@/utils/haptics.utils'
import { BoardPreview } from './BoardPreview'

jest.mock('@/utils/haptics.utils', () => ({ playHaptic: jest.fn() }))
jest.mock('@/home/utils/areaPreview.utils', () => {
  const actual = jest.requireActual('@/home/utils/areaPreview.utils')
  return { growAreas: jest.fn(actual.growAreas) }
})

const hidden = { includeHiddenElements: true }
const made = () => jest.mocked(growAreas).mock.calls.map(([rows, cols, max]) => [rows, cols, max])
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms))

const onResize = jest.fn()
const onDragChange = jest.fn()

function Board({ rows = 8, cols = 7, max = 5 }) {
  const [size, setSize] = useState<{ rows: number; cols: number } | null>(null)
  return (
    <BoardPreview
      rows={size?.rows ?? rows}
      cols={size?.cols ?? cols}
      maxRegionSize={max}
      onResize={(next) => {
        onResize(next)
        setSize(next)
      }}
      onDragChange={onDragChange}
    />
  )
}

type Handlers = {
  onStart(): void
  onUpdate(event: { translationX: number; translationY: number }): void
  onFinalize(): void
}

const handlers = () => (screen.getByTestId('gesture-detector', hidden).props.gesture as { config: Handlers }).config

/** The test window is 750 x 1334 points, so the box has its largest side, 350. */
const MAX_HALF = (350 - 44) / 2
const travel = (from: number, to: number) => halfFor(to, MAX_HALF) - halfFor(from, MAX_HALF)

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
  jest.mocked(Reanimated.useReducedMotion).mockReturnValue(false)
})

it('is decoration on one canvas, hidden from screen readers, with a handle of 44 pt', () => {
  render(<Board rows={25} cols={25} />)
  expect(screen.getByTestId('tectonic-custom-grid-box', hidden).props.accessibilityElementsHidden).toBe(true)
  expect(screen.queryByTestId('tectonic-custom-grid-box')).toBeNull()
  expect(screen.getAllByTestId('tectonic-custom-grid', hidden)).toHaveLength(1)
  expect(screen.getByTestId('tectonic-custom-handle', hidden)).toHaveStyle({ width: 44, height: 44 })
})

it('puts the handle on the bottom-right corner of the board', () => {
  render(<Board />)
  const cell = cellSide(8, 7, MAX_HALF)
  expect(screen.getByTestId('tectonic-custom-handle', hidden)).toHaveStyle({
    transform: [{ translateX: MAX_HALF + (7 * cell) / 2 }, { translateY: MAX_HALF + (8 * cell) / 2 }],
  })
})

it('steps the size as far as the finger moves from the middle, with a haptic for each step', () => {
  render(<Board />)
  act(() => {
    handlers().onStart()
    handlers().onUpdate({ translationX: travel(7, 9), translationY: travel(8, 11) })
  })
  expect(onResize).toHaveBeenLastCalledWith({ rows: 11, cols: 9 })
  act(() => handlers().onUpdate({ translationX: travel(7, 9), translationY: travel(8, 11) }))
  expect(onResize).toHaveBeenCalledTimes(1)
  expect(playHaptic).toHaveBeenCalledTimes(1)
  expect(playHaptic).toHaveBeenCalledWith('tap')
})

/** A shared value on Android before the UI thread ran a write of the JS thread: get() still gives the old value. */
function useLateSharedValue<Value>(initial: Value) {
  const [shared] = useState(() => ({ value: initial, get: () => initial, set: () => {} }))
  return shared
}

it('steps from the size at the touch when the first move arrives before the UI thread ran', () => {
  jest
    .spyOn(Reanimated, 'useSharedValue')
    .mockImplementation(useLateSharedValue as unknown as typeof Reanimated.useSharedValue)
  render(<Board />)
  act(() => {
    handlers().onStart()
    handlers().onUpdate({ translationX: travel(7, 9), translationY: travel(8, 11) })
  })
  expect(onResize).toHaveBeenLastCalledWith({ rows: 11, cols: 9 })
})

it('tells the sheet when the finger holds the handle', () => {
  render(<Board />)
  act(() => handlers().onStart())
  expect(onDragChange).toHaveBeenLastCalledWith(true)
  act(() => handlers().onFinalize())
  expect(onDragChange).toHaveBeenLastCalledWith(false)
})

it('makes the areas after the sheet rose, and not again without a change', () => {
  render(<Board />)
  wait(349)
  expect(made()).toEqual([])
  wait(1)
  wait(2000)
  expect(made()).toEqual([[8, 7, 5]])
})

it('makes new areas at once for another area size', () => {
  const view = render(<Board />)
  wait(350)
  view.rerender(<Board max={7} />)
  wait(0)
  expect(made()).toEqual([
    [8, 7, 5],
    [8, 7, 7],
  ])
})

it('waits for a pause after a step', () => {
  const view = render(<Board />)
  wait(350)
  view.rerender(<Board rows={9} />)
  wait(449)
  view.rerender(<Board rows={10} />)
  wait(449)
  expect(made()).toHaveLength(1)
  wait(1)
  expect(made().at(-1)).toEqual([10, 7, 5])
})

it('makes areas again when the size goes back before the pause ends', () => {
  const view = render(<Board />)
  wait(350)
  view.rerender(<Board rows={9} />)
  view.rerender(<Board rows={8} />)
  wait(450)
  expect(made()).toEqual([
    [8, 7, 5],
    [8, 7, 5],
  ])
})

it('waits longer while the finger holds still, and not long after it lets go', () => {
  render(<Board />)
  wait(350)
  act(() => {
    handlers().onStart()
    handlers().onUpdate({ translationX: 0, translationY: travel(8, 11) })
  })
  wait(499)
  expect(made()).toHaveLength(1)
  wait(1)
  expect(made().at(-1)).toEqual([11, 7, 5])
  act(() => handlers().onUpdate({ translationX: 0, translationY: travel(8, 12) }))
  act(() => handlers().onFinalize())
  wait(80)
  expect(made().at(-1)).toEqual([12, 7, 5])
})
