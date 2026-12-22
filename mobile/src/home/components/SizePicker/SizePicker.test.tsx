import { fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { IntlProvider } from 'react-intl'
import type { Level } from '@sudoku/core'
import { CATALOGUES } from '@/i18n/messages'
import { SizePicker } from './SizePicker'

// The test renderer has no native node, so findNodeHandle gives a fixed handle.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({ findNodeHandle: () => 7 }))

function renderPicker(level: Level | null, locale: 'en' | 'nl' = 'en', busy = false) {
  const props = { level, onPick: jest.fn(), onClose: jest.fn() }
  render(
    <IntlProvider locale={locale} messages={CATALOGUES[locale]}>
      <SizePicker {...props} busy={busy} />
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

it('closes on a tap on the backdrop', () => {
  const { onClose } = renderPicker('easy')
  fireEvent.press(screen.getByTestId('tectonic-size-backdrop', { includeHiddenElements: true }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('moves the screen reader focus to the title when it opens', () => {
  const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  renderPicker('easy')
  expect(focus).toHaveBeenCalledWith(7)
  focus.mockRestore()
})

it('shows a busy state, disables the sizes and ignores a close while it makes the puzzle', () => {
  const { onPick, onClose } = renderPicker('easy', 'en', true)
  expect(screen.getByText('Making your puzzle')).toBeTruthy()
  fireEvent.press(screen.getByTestId('tectonic-size-small'))
  fireEvent.press(screen.getByTestId('tectonic-size-backdrop', { includeHiddenElements: true }))
  fireEvent.press(screen.getByTestId('tectonic-size-cancel'))
  expect(onPick).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
})

it('speaks Dutch', () => {
  renderPicker('easy', 'nl')
  expect(screen.getByRole('button', { name: 'Klein, 5 bij 4' })).toBeTruthy()
})

it('adds the big grids in a development build', () => {
  const onPick = jest.fn()
  render(<SizePicker level="easy" onPick={onPick} onClose={jest.fn()} />)
  fireEvent.press(screen.getByTestId('tectonic-size-dev-20x20'))
  expect(onPick).toHaveBeenCalledWith({ rows: 20, cols: 20 })
})

function typeSize(rows: string, cols: string) {
  fireEvent.changeText(screen.getByTestId('tectonic-size-dev-rows'), rows)
  fireEvent.changeText(screen.getByTestId('tectonic-size-dev-cols'), cols)
  fireEvent.press(screen.getByTestId('tectonic-size-dev-custom'))
}

it('starts a game of the typed size', () => {
  const { onPick } = renderPicker('easy')
  typeSize('2', '20')
  expect(onPick).toHaveBeenCalledWith({ rows: 2, cols: 20 })
})

it('refuses a typed side below 2 or above 20', () => {
  const { onPick } = renderPicker('easy')
  typeSize('1', '5')
  typeSize('5', '21')
  typeSize('', '5')
  expect(onPick).not.toHaveBeenCalled()
  expect(screen.getByTestId('tectonic-size-dev-custom')).toBeDisabled()
})

it('hides the dev sizes and inputs outside the development variant', () => {
  const dev: unknown = Reflect.get(globalThis, '__DEV__')
  Reflect.set(globalThis, '__DEV__', false)
  try {
    renderPicker('easy')
    expect(screen.queryByTestId('tectonic-size-dev-20x20')).toBeNull()
    expect(screen.queryByTestId('tectonic-size-dev-rows')).toBeNull()
  } finally {
    Reflect.set(globalThis, '__DEV__', dev)
  }
})
