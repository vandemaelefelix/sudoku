import { fireEvent, render, screen } from '@testing-library/react-native'
import { IntlProvider } from 'react-intl'
import type { Level } from '@sudoku/core'
import { CATALOGUES } from '@/i18n/messages'
import { SizePicker } from './SizePicker'

function renderPicker(level: Level | null, locale: 'en' | 'nl' = 'en') {
  const props = { level, onPick: jest.fn(), onClose: jest.fn() }
  render(
    <IntlProvider locale={locale} messages={CATALOGUES[locale]}>
      <SizePicker {...props} />
    </IntlProvider>,
  )
  return props
}

it('shows nothing while no level is chosen', () => {
  renderPicker(null)
  expect(screen.queryByTestId('tectonic-size-small')).toBeNull()
})

it('lists the three sizes for Easy and Medium', () => {
  for (const level of ['easy', 'medium'] as const) {
    const { unmount } = render(
      <IntlProvider locale="en" messages={CATALOGUES.en}>
        <SizePicker level={level} onPick={jest.fn()} onClose={jest.fn()} />
      </IntlProvider>,
    )
    for (const id of ['small', 'medium', 'large']) expect(screen.getByTestId(`tectonic-size-${id}`)).toBeTruthy()
    unmount()
  }
})

it('lists only the sizes that allow Expert', () => {
  renderPicker('expert')
  expect(screen.queryByTestId('tectonic-size-small')).toBeNull()
  expect(screen.getByTestId('tectonic-size-medium')).toBeTruthy()
  expect(screen.getByTestId('tectonic-size-large')).toBeTruthy()
})

it('lists no size for Hard', () => {
  renderPicker('hard')
  expect(screen.queryByTestId('tectonic-size-small')).toBeNull()
  expect(screen.queryByTestId('tectonic-size-medium')).toBeNull()
})

it('names each size and gives its grid on the button', () => {
  renderPicker('easy')
  expect(screen.getByRole('button', { name: 'Small, 5 by 4' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Large, 11 by 9' })).toBeTruthy()
})

it('gives the chosen size on a tap', () => {
  const { onPick } = renderPicker('expert')
  fireEvent.press(screen.getByTestId('tectonic-size-large'))
  expect(onPick).toHaveBeenCalledWith({ rows: 11, cols: 9 })
})

it('closes on Cancel', () => {
  const { onClose } = renderPicker('easy')
  fireEvent.press(screen.getByTestId('tectonic-size-cancel'))
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('speaks Dutch', () => {
  renderPicker('easy', 'nl')
  expect(screen.getByRole('button', { name: 'Klein, 5 bij 4' })).toBeTruthy()
})
