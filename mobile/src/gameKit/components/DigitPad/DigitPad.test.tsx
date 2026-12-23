import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, Text } from 'react-native'
import { cobalt } from '@/theme/themes/cobalt'
import { DigitPad } from './DigitPad'

const style = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)

function renderPad(current = 5, hint: number | null = null) {
  const onPick = jest.fn()
  render(<DigitPad place={{ row: 2, column: 3 }} current={current} hint={hint} onPick={onPick} />)
  return onPick
}

it('sends each key, and 0 for Empty', () => {
  const onPick = renderPad()
  for (let digit = 1; digit <= 9; digit++) fireEvent.press(screen.getByLabelText(`Set ${digit}`))
  fireEvent.press(screen.getByLabelText('Empty cell'))
  expect(onPick.mock.calls.map(([digit]) => digit)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 0])
})

it('puts 1 to 5 in the first row, and 6 to 9 with Empty in the second, all keys 50 high', () => {
  renderPad()
  expect(screen.getByTestId('correction-pad-row-0')).toHaveTextContent('12345')
  expect(screen.getByTestId('correction-pad-row-1')).toHaveTextContent('6789Empty')
  expect(style('correction-key-1')).toMatchObject({ height: 50, flex: 1 })
  expect(style('correction-clear')).toMatchObject({ height: 50, flex: 1 })
})

it('highlights the reading of the cell', () => {
  renderPad()
  expect(screen.getByTestId('correction-key-5').props.accessibilityState).toMatchObject({ selected: true })
  expect(style('correction-key-5')).toMatchObject({ backgroundColor: cobalt.components.button.primary })
  expect(style('correction-key-4')).toMatchObject({ backgroundColor: cobalt.components.panel.key })
})

it('highlights Empty for an empty reading', () => {
  renderPad(0)
  expect(screen.getByTestId('correction-clear').props.accessibilityState).toMatchObject({ selected: true })
  expect(style('correction-clear')).toMatchObject({ backgroundColor: cobalt.components.button.primary })
})

it('rings the second guess, also on Empty, and nothing without a guess', () => {
  renderPad(5, 9)
  expect(screen.getByTestId('correction-key-9')).toContainElement(screen.getByTestId('correction-hint'))
  screen.unmount()
  renderPad(5, 0)
  expect(screen.getByTestId('correction-clear')).toContainElement(screen.getByTestId('correction-hint'))
  screen.unmount()
  renderPad()
  expect(screen.queryByTestId('correction-hint')).toBeNull()
})

it('says which cell each key changes', () => {
  renderPad()
  for (const testID of ['correction-key-1', 'correction-clear']) {
    expect(screen.getByTestId(testID).props.accessibilityHint).toBe('Changes row 2, column 3')
  }
})

it('shows a control under the keys', () => {
  render(
    <DigitPad place={{ row: 1, column: 1 }} current={0} onPick={jest.fn()}>
      <Text>Given</Text>
    </DigitPad>,
  )
  expect(screen.getByText('Given')).toBeTruthy()
})
