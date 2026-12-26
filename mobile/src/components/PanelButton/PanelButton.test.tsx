import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { PanelButton } from './PanelButton'
import { cobalt } from '@/theme/themes/cobalt'

const style = () => StyleSheet.flatten(screen.getByRole('button').props.style)

it.each(['primary', 'second', 'text'] as const)('is 52 high and square as %s', (kind) => {
  render(<PanelButton label="Go" kind={kind} />)
  expect(style()).toMatchObject({ minHeight: 52, borderRadius: cobalt.components.button.radius })
})

it('draws primary filled, second outlined and text bare', () => {
  render(<PanelButton label="Go" kind="primary" />)
  expect(style().backgroundColor).toBe(cobalt.components.button.primary)
  screen.rerender(<PanelButton label="Go" kind="second" />)
  expect(style()).toMatchObject({
    backgroundColor: cobalt.components.button.second,
    borderColor: cobalt.components.button.outline,
  })
  screen.rerender(<PanelButton label="Go" kind="text" />)
  expect(style().backgroundColor).toBeUndefined()
  expect(style().borderWidth).toBeUndefined()
})

it('shows a caption under the label and reads an own accessibility label', () => {
  render(<PanelButton label="Continue" caption="Easy" accessibilityLabel="Continue Easy game" kind="primary" />)
  expect(screen.getByText('Easy')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Continue Easy game' })).toBeTruthy()
})

it('shows an icon before the label', () => {
  render(<PanelButton label="Go" kind="second" icon={<View testID="mark" />} />)
  expect(screen.getByTestId('mark')).toBeTruthy()
})

it('does not act while busy and says so', () => {
  const onPress = jest.fn()
  render(<PanelButton label="Sign in" kind="primary" busy onPress={onPress} />)
  const button = screen.getByRole('button', { name: 'Sign in' })
  expect(button.props.accessibilityState).toEqual({ disabled: true, busy: true })
  fireEvent.press(button)
  expect(onPress).not.toHaveBeenCalled()
})

it('shows the wave line while busy, at full strength and the same size', () => {
  render(<PanelButton testID="go" label="Go" kind="primary" />)
  expect(screen.queryByTestId('busy-wave')).toBeNull()
  const rest = style()
  screen.rerender(<PanelButton testID="go" label="Go" kind="primary" busy />)
  expect(screen.getByTestId('busy-wave')).toBeTruthy()
  expect(screen.getByTestId('go-fade')).toHaveStyle({ opacity: 1 })
  expect(style()).toEqual(rest)
})

it('keeps the wave line with Reduce Motion', () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  render(<PanelButton label="Go" kind="second" busy />)
  expect(screen.getByTestId('busy-wave')).toBeTruthy()
  jest.mocked(useReducedMotion).mockReturnValue(false)
})
