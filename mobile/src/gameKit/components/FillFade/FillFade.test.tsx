import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { FillFade } from './FillFade'

const styleFor = (key: string) => (key === 'peer' ? { opacity: 0.5 } : key === 'same' ? { opacity: 0.8 } : undefined)

it('crossfades when fillKey changes and omits testID when styleFor returns undefined', () => {
  render(<FillFade fillKey="none" styleFor={styleFor} testID="cell-0-shade" />)
  expect(screen.queryByTestId('cell-0-shade')).toBeNull()

  screen.rerender(<FillFade fillKey="peer" styleFor={styleFor} testID="cell-0-shade" />)
  expect(StyleSheet.flatten(screen.getByTestId('cell-0-shade').props.style)).toMatchObject({
    opacity: 0.5,
  })
  expect(screen.getByTestId('cell-0-shade-fade')).toBeTruthy()
})
