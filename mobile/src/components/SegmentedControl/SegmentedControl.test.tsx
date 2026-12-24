import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as reanimated from 'react-native-reanimated'
import { cobalt } from '@/theme/themes/cobalt'
import { easeInOut } from '@/utils/motion.utils'
import { INDICATOR_MS } from './SegmentedControl.constants'
import { SegmentedControl } from './SegmentedControl'

const options = [
  { value: 'a', label: 'One' },
  { value: 'b', label: 'Two' },
  { value: 'c', label: 'Three' },
] as const

const control = (value: 'a' | 'b' | 'c' = 'a', kind: 'buttons' | 'tabs' = 'buttons') => (
  <SegmentedControl options={options} value={value} onChange={jest.fn()} testID="control" kind={kind} />
)

/** The cells view has the inner box of the frame. A layout event gives it its width, like the device does. */
function layOut(width: number) {
  fireEvent(screen.getByTestId('control-indicator-cells'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height: 44 } },
  })
}

/** The Reanimated mock reads a shared value at render, and the control sets it in an effect. So render once more. */
function settle(value: 'a' | 'b' | 'c') {
  screen.rerender(control(value))
}

const flat = (node: { props: { style?: unknown } }): Record<string, unknown> =>
  StyleSheet.flatten(node.props.style as never) as Record<string, unknown>

describe('the look of a row of grid cells (ADR-026)', () => {
  it('has square corners and a frame of the weight of the grid lines, with no filled track', () => {
    const { toJSON } = render(control())
    const frame = flat(toJSON() as never)
    expect(frame).toMatchObject({
      borderWidth: cobalt.components.button.outlineWidth,
      borderColor: cobalt.components.grid.frame,
      backgroundColor: cobalt.colors.surface,
    })
    expect(frame.borderRadius).toBeUndefined()
  })

  it('divides the cells by lines of the box-line weight, centred on the edges between the cells, and draws none before layout', () => {
    const { UNSAFE_queryAllByProps } = render(control())
    expect(
      UNSAFE_queryAllByProps({ pointerEvents: 'none' }).filter((node) => typeof node.type === 'string'),
    ).toHaveLength(1)
    layOut(300)
    const lines = screen
      .UNSAFE_queryAllByProps({ pointerEvents: 'none' })
      .filter((node) => typeof node.type === 'string' && flat(node).width === cobalt.components.button.outlineWidth)
    expect(lines.map((node) => flat(node).left)).toEqual([100 - 0.75, 200 - 0.75])
    expect(flat(lines[0]!)).toMatchObject({ backgroundColor: cobalt.components.grid.boxLine, top: 0, bottom: 0 })
  })

  it('draws the selected cell with a solid accent fill and no ring', () => {
    render(control())
    expect(flat(screen.getByTestId('control-indicator'))).toMatchObject({ backgroundColor: cobalt.colors.accent })
    expect(flat(screen.getByTestId('control-indicator')).borderWidth).toBeUndefined()
    expect(flat(screen.getByTestId('control-indicator')).borderRadius).toBeUndefined()
  })

  it('writes the selected label in the on-accent colour and the other labels in muted text', () => {
    render(control('b'))
    layOut(300)
    settle('b')
    expect(flat(screen.getByText('Two')).color).toBe(cobalt.colors.onAccent)
    expect(flat(screen.getByText('One')).color).toBe(cobalt.colors.textMuted)
  })

  it('gives each cell a 44 pt touch target: the row is 44 pt high and the cells fill it', () => {
    render(control())
    expect(flat(screen.getByTestId('control-indicator-cells')).minHeight).toBeGreaterThanOrEqual(44)
    for (const name of ['One', 'Two', 'Three']) {
      expect(flat(screen.getByRole('button', { name })).flex).toBe(1)
    }
  })
})

it('reports the value of the cell that is tapped', () => {
  const onChange = jest.fn()
  render(<SegmentedControl options={options} value="a" onChange={onChange} testID="control" />)
  fireEvent.press(screen.getByRole('button', { name: 'Three' }))
  expect(onChange).toHaveBeenCalledWith('c')
})

it('keeps the cell of a disabled option, which does not act, and says its own accessibility label', () => {
  const onChange = jest.fn()
  render(
    <SegmentedControl
      options={[
        { value: 'a', label: 'One', disabled: true },
        { value: 'b', label: 'Two', accessibilityLabel: 'Up to two' },
      ]}
      value="b"
      onChange={onChange}
      testID="control"
    />,
  )
  fireEvent.press(screen.getByTestId('control-a'))
  expect(onChange).not.toHaveBeenCalled()
  expect(screen.getByTestId('control-a')).toBeDisabled()
  expect(flat(screen.getByTestId('control-a')).opacity).toBe(cobalt.opacity.disabled)
  expect(screen.getByRole('button', { name: 'Up to two' })).toBeTruthy()
})

it('is a tab bar for VoiceOver when asked', () => {
  render(control('a', 'tabs'))
  expect(screen.getByRole('tab', { name: 'One', selected: true })).toBeTruthy()
  expect(screen.getAllByRole('tab')).toHaveLength(3)
})

const frame = () => {
  const style = flat(screen.getByTestId('control-indicator')) as { width: number; transform: [{ translateX: number }] }
  return { x: style.transform[0].translateX, width: style.width }
}

describe('the indicator is exactly the selected cell', () => {
  it.each([
    ['first', 'a', 0],
    ['middle', 'b', 100],
    ['last', 'c', 200],
  ] as const)('is the %s cell, flush with the edges of the frame, for a content box of 300 pt', (_name, value, x) => {
    render(control(value))
    layOut(300)
    settle(value)
    expect(frame()).toEqual({ x, width: 100 })
    // Top, bottom and left come from the same box as the cells: the ring is inside the cell, never outside it.
    expect(flat(screen.getByTestId('control-indicator'))).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
    })
  })

  it('uses equal cell widths that fill the content box with a width that is not a whole number', () => {
    render(control('c'))
    layOut(301)
    settle('c')
    const { x, width } = frame()
    expect(width).toBeCloseTo(301 / 3, 10)
    expect(x + width).toBeCloseTo(301, 10)
  })

  it('shows nothing before the first layout', () => {
    render(control())
    expect(flat(screen.getByTestId('control-indicator')).opacity).toBe(0)
  })

  it('places the indicator at once on the first layout, with no timing', () => {
    const timing = jest.spyOn(reanimated, 'withTiming')
    render(control('b'))
    layOut(300)
    settle('b')
    expect(frame()).toEqual({ x: 100, width: 100 })
    expect(timing).not.toHaveBeenCalled()
    timing.mockRestore()
  })

  it('slides from the previous cell to the new one with one timing of INDICATOR_MS, x and width together', () => {
    const timing = jest.spyOn(reanimated, 'withTiming')
    render(control('a'))
    layOut(300)
    settle('a')
    timing.mockClear()
    settle('c')
    expect(timing).toHaveBeenCalledTimes(1)
    expect(timing).toHaveBeenCalledWith(200, expect.objectContaining({ duration: INDICATOR_MS, easing: easeInOut }))
    // The width of the indicator is one cell before and after, so the move is only the translation.
    expect(frame().width).toBe(100)
    timing.mockRestore()
  })

  it('places the indicator at once again when the width of the control changes, for example on a rotation', () => {
    const timing = jest.spyOn(reanimated, 'withTiming')
    render(control('b'))
    layOut(300)
    settle('b')
    layOut(450)
    settle('b')
    expect(frame()).toEqual({ x: 150, width: 150 })
    expect(timing).not.toHaveBeenCalled()
    timing.mockRestore()
  })
})

const item = (placeKey: number, value: 'a' | 'c') => (
  <SegmentedControl options={options} value={value} onChange={jest.fn()} testID="control" placeKey={placeKey} />
)

it('places the indicator at once when the control shows the choice of another item', () => {
  const timing = jest.spyOn(reanimated, 'withTiming')
  render(item(1, 'a'))
  layOut(300)
  screen.rerender(item(1, 'a'))
  timing.mockClear()
  screen.rerender(item(2, 'c'))
  screen.rerender(item(2, 'c'))
  expect(frame()).toEqual({ x: 200, width: 100 })
  expect(timing).not.toHaveBeenCalled()
  timing.mockRestore()
})

it('gives each cell the test ID <testID>-<value>, with its selected state', () => {
  const onChange = jest.fn()
  render(<SegmentedControl options={options} value="a" onChange={onChange} testID="control" />)
  expect(screen.getByTestId('control-a')).toHaveProp('accessibilityState', { selected: true })
  expect(screen.getByTestId('control-b')).toHaveProp('accessibilityState', { selected: false })
  fireEvent.press(screen.getByTestId('control-c'))
  expect(onChange).toHaveBeenCalledWith('c')
})
