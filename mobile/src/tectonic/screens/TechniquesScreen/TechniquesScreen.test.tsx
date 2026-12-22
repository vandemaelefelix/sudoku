import { fireEvent, render, screen } from '@testing-library/react-native'
import { TechniquesScreen } from './TechniquesScreen'

it('lists the six techniques in hint order, with their names and definitions', () => {
  render(<TechniquesScreen onBack={jest.fn()} onOpen={jest.fn()} />)
  const rows = screen.getAllByRole('button').filter((row) => row.props.accessibilityLabel !== 'Back')
  expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
    'Naked single',
    'Hidden single',
    'Shared neighbour',
    'Naked subset',
    'Hidden subset',
    'Trial and error',
  ])
  expect(screen.getByTestId('tectonic-learn-list')).toBeTruthy()
  expect(screen.getByText('A cell where only one digit fits.')).toBeTruthy()
})

it('opens a technique by its namespaced id', () => {
  const onOpen = jest.fn()
  render(<TechniquesScreen onBack={jest.fn()} onOpen={onOpen} />)
  fireEvent.press(screen.getByRole('button', { name: 'Hidden subset' }))
  expect(onOpen).toHaveBeenCalledWith('tectonic.technique.hiddenSubset')
})

it('goes back', () => {
  const onBack = jest.fn()
  render(<TechniquesScreen onBack={onBack} onOpen={jest.fn()} />)
  fireEvent.press(screen.getByRole('button', { name: 'Back' }))
  expect(onBack).toHaveBeenCalled()
})
