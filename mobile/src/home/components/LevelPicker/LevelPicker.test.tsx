import { fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { IntlProvider } from 'react-intl'
import { TECTONIC_SIZES, type TectonicSize } from '@sudoku/core'
import { CATALOGUES } from '@/i18n/messages'
import { LevelPicker } from './LevelPicker'

jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({ findNodeHandle: () => 7 }))

const SMALL = TECTONIC_SIZES.find((s) => s.rows === 5)!
const MEDIUM = TECTONIC_SIZES.find((s) => s.rows === 8)!
const LARGE = TECTONIC_SIZES.find((s) => s.rows === 11)!

function renderPicker(size: TectonicSize | null, locale: 'en' | 'nl' = 'en') {
  const props = { size, onPick: jest.fn(), onClose: jest.fn() }
  render(
    <IntlProvider locale={locale} messages={CATALOGUES[locale]}>
      <LevelPicker {...props} />
    </IntlProvider>,
  )
  return props
}

it('shows nothing while no size is chosen', () => {
  renderPicker(null)
  expect(screen.queryByTestId('tectonic-level-easy')).toBeNull()
})

it('shows only Easy and Medium for Small and hides unavailable levels', () => {
  renderPicker(SMALL)
  expect(screen.getByTestId('tectonic-level-easy')).toBeTruthy()
  expect(screen.getByTestId('tectonic-level-medium')).toBeTruthy()
  expect(screen.queryByTestId('tectonic-level-hard')).toBeNull()
  expect(screen.queryByTestId('tectonic-level-expert')).toBeNull()
})

it('shows Easy, Medium and Expert for Medium and Large, and hides Hard', () => {
  for (const size of [MEDIUM, LARGE]) {
    const { unmount } = render(
      <IntlProvider locale="en" messages={CATALOGUES.en}>
        <LevelPicker size={size} onPick={jest.fn()} onClose={jest.fn()} />
      </IntlProvider>,
    )
    expect(screen.getByTestId('tectonic-level-easy')).toBeTruthy()
    expect(screen.getByTestId('tectonic-level-medium')).toBeTruthy()
    expect(screen.getByTestId('tectonic-level-expert')).toBeTruthy()
    expect(screen.queryByTestId('tectonic-level-hard')).toBeNull()
    unmount()
  }
})

it('starts the chosen level on one tap', () => {
  const { onPick } = renderPicker(MEDIUM)
  fireEvent.press(screen.getByTestId('tectonic-level-expert'))
  expect(onPick).toHaveBeenCalledWith('expert')
})

it('closes on Cancel and on backdrop tap', () => {
  const { onClose } = renderPicker(SMALL)
  fireEvent.press(screen.getByTestId('tectonic-level-cancel'))
  fireEvent.press(screen.getByTestId('tectonic-level-backdrop', { includeHiddenElements: true }))
  expect(onClose).toHaveBeenCalledTimes(2)
})

it('moves screen reader focus to the title when it opens', () => {
  const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  renderPicker(SMALL)
  expect(focus).toHaveBeenCalledWith(7)
  focus.mockRestore()
})

it('speaks Dutch', () => {
  renderPicker(SMALL, 'nl')
  expect(screen.getByText('Kies een niveau, Klein')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Gemakkelijk' })).toBeTruthy()
})
