import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet, Text } from 'react-native'
import { CheckCard } from './CheckCard'

const props = () => ({
  testID: 'card',
  progress: null,
  textKey: 1,
  question: 'What is it?',
  place: 'Row 1, column 1',
  bodyHeight: 164,
  animate: false,
  onClose: jest.fn(),
  children: <Text>answers</Text>,
})

it('keeps the place of the progress dots when it has none', () => {
  const { rerender } = render(<CheckCard {...props()} />)
  expect(screen.queryByTestId('correction-progress')).toBeNull()
  expect(StyleSheet.flatten(screen.getByTestId('correction-progress-space').props.style).height).toBe(8)
  rerender(<CheckCard {...props()} progress={{ label: '0 of 1', dots: [{ key: 1, done: false, now: true }] }} />)
  expect(screen.queryByTestId('correction-progress-space')).toBeNull()
  expect(screen.getByLabelText('0 of 1')).toBeTruthy()
})

it('gives the answers the height that it gets, at the bottom', () => {
  render(<CheckCard {...props()} />)
  expect(StyleSheet.flatten(screen.getByTestId('correction-answers').props.style)).toMatchObject({
    minHeight: 164,
    justifyContent: 'flex-end',
  })
})

it('closes', () => {
  const p = props()
  render(<CheckCard {...p} />)
  fireEvent.press(screen.getByTestId('correction-close'))
  expect(p.onClose).toHaveBeenCalledTimes(1)
})
