import { render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { SectionHeading } from './SectionHeading'

it('shows the title as a header', () => {
  render(<SectionHeading title="Assists" />)
  expect(screen.getByRole('header', { name: 'Assists' })).toBeTruthy()
})

it('shows the hint and the children under the title', () => {
  render(
    <SectionHeading title="Assists" hint="Help on the grid.">
      <Text>Picker</Text>
    </SectionHeading>,
  )
  expect(screen.getByText('Help on the grid.')).toBeTruthy()
  expect(screen.getByText('Picker')).toBeTruthy()
})

it('draws the wavy rule unless the screen turns it off', () => {
  const view = render(<SectionHeading title="Assists" />)
  expect(screen.getByTestId('decoration-opart-section-rule')).toBeTruthy()
  view.rerender(<SectionHeading title="Assists" rule={false} />)
  expect(screen.queryByTestId('decoration-opart-section-rule')).toBeNull()
})

it('shows no hint when it gets none', () => {
  render(<SectionHeading title="Assists" />)
  expect(screen.queryByText('Help on the grid.')).toBeNull()
})
