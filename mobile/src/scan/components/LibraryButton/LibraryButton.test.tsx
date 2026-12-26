import { fireEvent, render, screen } from '@testing-library/react-native'
import { LibraryButton } from './LibraryButton'

it('shows the wave line and takes no tap while the photo is picked', () => {
  const onPress = jest.fn()
  const { rerender } = render(<LibraryButton onPress={onPress} />)
  expect(screen.queryByTestId('busy-wave')).toBeNull()
  rerender(<LibraryButton onPress={onPress} busy />)
  expect(screen.getByTestId('busy-wave')).toBeTruthy()
  expect(screen.getByTestId('scan-library').props.accessibilityState).toEqual({ disabled: true, busy: true })
  fireEvent.press(screen.getByTestId('scan-library'))
  expect(onPress).not.toHaveBeenCalled()
})
