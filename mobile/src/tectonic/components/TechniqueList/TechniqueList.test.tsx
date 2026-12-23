import { fireEvent, render, screen } from '@testing-library/react-native'
import { TechniqueList } from './TechniqueList'

it('lists the six techniques in hint order, with their names and definitions', () => {
  render(<TechniqueList onOpen={jest.fn()} />)
  const rows = screen.getAllByRole('button')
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
  render(<TechniqueList onOpen={onOpen} />)
  fireEvent.press(screen.getByRole('button', { name: 'Hidden subset' }))
  expect(onOpen).toHaveBeenCalledWith('tectonic.technique.hiddenSubset')
})
