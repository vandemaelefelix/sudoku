import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { IntlProvider } from 'react-intl'
import { ScrollView, StyleSheet } from 'react-native'
import { CATALOGUES } from '@/i18n/messages'
import { playHaptic } from '@/utils/haptics.utils'
import { CustomSheet, type CustomDraft } from './CustomSheet'

jest.mock('@/utils/haptics.utils', () => ({ playHaptic: jest.fn() }))

const BASE_DRAFT: CustomDraft = { rows: 8, cols: 7, maxRegionChoice: null, level: 'medium' }

function Harness({
  initial = BASE_DRAFT,
  error = null,
  onStart = jest.fn(),
  onClose = jest.fn(),
  locale = 'en',
}: {
  initial?: CustomDraft
  error?: string | null
  onStart?: jest.Mock
  onClose?: jest.Mock
  locale?: 'en' | 'nl'
}) {
  const [draft, setDraft] = useState(initial)
  return (
    <IntlProvider locale={locale} messages={CATALOGUES[locale]}>
      <CustomSheet visible draft={draft} error={error} onChange={setDraft} onStart={onStart} onClose={onClose} />
    </IntlProvider>
  )
}

beforeEach(() => jest.clearAllMocks())

it('shows the board preview, the rows and columns, the default region size, the four levels and Start', () => {
  render(<Harness />)
  expect(screen.getByTestId('tectonic-custom-grid-box', { includeHiddenElements: true })).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-handle', { includeHiddenElements: true })).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-size-label')).toHaveTextContent('8')
  expect(screen.getByTestId('tectonic-custom-cols-label')).toHaveTextContent('7')
  expect(screen.getByTestId('tectonic-custom-region-5')).toBeSelected()
  for (const level of ['easy', 'medium', 'hard', 'expert']) {
    expect(screen.getByTestId(`tectonic-custom-level-${level}`)).toBeTruthy()
  }
  expect(screen.getByTestId('tectonic-custom-start')).toBeTruthy()
})

it('shows the generator default region size (6) when a side is over 12 before the player chooses one', () => {
  render(<Harness />)
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '13')
  expect(screen.getByTestId('tectonic-custom-region-6')).toBeSelected()
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '12')
  expect(screen.getByTestId('tectonic-custom-region-5')).toBeSelected()
})

it('keeps the player chosen region size even when crossing side 12', () => {
  render(<Harness />)
  fireEvent.press(screen.getByTestId('tectonic-custom-region-7'))
  expect(screen.getByTestId('tectonic-custom-region-7')).toBeSelected()
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '15')
  expect(screen.getByTestId('tectonic-custom-region-7')).toBeSelected()
})

it('offers region sizes from 4 on a small grid', () => {
  const onStart = jest.fn()
  render(<Harness onStart={onStart} />)
  expect(screen.queryByTestId('tectonic-custom-region-3')).toBeNull()
  fireEvent.press(screen.getByTestId('tectonic-custom-region-4'))
  expect(screen.getByTestId('tectonic-custom-region-4')).toBeSelected()
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenCalledWith({ rows: 8, cols: 7, maxRegionSize: 4, level: 'medium' })
})

it('does not offer maximum region size 4 on a grid over 64 cells', () => {
  const onStart = jest.fn()
  render(<Harness initial={{ rows: 11, cols: 9, maxRegionChoice: null, level: 'medium' }} onStart={onStart} />)
  expect(screen.getByRole('button', { name: 'Up to 4' })).toBeDisabled()
  fireEvent.press(screen.getByTestId('tectonic-custom-region-4'))
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenCalledWith({ rows: 11, cols: 9, maxRegionSize: 5, level: 'medium' })
})

it('raises a chosen 4 to 5 when the grid grows over 64 cells, also from remembered settings', () => {
  const onStart = jest.fn()
  render(<Harness initial={{ rows: 8, cols: 8, maxRegionChoice: 4, level: 'medium' }} onStart={onStart} />)
  expect(screen.getByTestId('tectonic-custom-region-4')).toBeSelected()
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '9')
  expect(screen.getByTestId('tectonic-custom-region-5')).toBeSelected()
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenLastCalledWith({ rows: 9, cols: 8, maxRegionSize: 5, level: 'medium' })
})

it('keeps the sheet below the top inset and lets it shrink, so that it scrolls', () => {
  render(<Harness />)
  const style = StyleSheet.flatten(screen.getByTestId('tectonic-custom-sheet').props.style)
  expect(style).toMatchObject({ flexShrink: 1, marginTop: expect.any(Number) })
})

it('refuses typed rows or cols outside 2 to 50 and disables Start', () => {
  const onStart = jest.fn()
  render(<Harness onStart={onStart} />)
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '1')
  expect(screen.getByTestId('tectonic-custom-size-error')).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-start')).toBeDisabled()
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '51')
  expect(screen.getByTestId('tectonic-custom-start')).toBeDisabled()
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '50')
  fireEvent.changeText(screen.getByTestId('tectonic-custom-cols'), '2')
  fireEvent.press(screen.getByTestId('tectonic-custom-level-hard'))
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenCalledWith({ rows: 50, cols: 2, maxRegionSize: 6, level: 'hard' })
})

it('steps the rows and columns with the buttons, with a light haptic, and stops at the limits', () => {
  const onStart = jest.fn()
  render(<Harness initial={{ rows: 49, cols: 3, maxRegionChoice: null, level: 'medium' }} onStart={onStart} />)
  fireEvent.press(screen.getByRole('button', { name: 'One row more' }))
  fireEvent.press(screen.getByRole('button', { name: 'One column less' }))
  expect(playHaptic).toHaveBeenCalledTimes(2)
  expect(playHaptic).toHaveBeenCalledWith('tap')
  expect(screen.getByRole('button', { name: 'One row more' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'One column less' })).toBeDisabled()
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenCalledWith({ rows: 50, cols: 2, maxRegionSize: 6, level: 'medium' })
})

it('keeps the typed text equal to the size that a button gives', () => {
  render(<Harness />)
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.press(screen.getByTestId('tectonic-custom-rows-more'))
  expect(screen.getByTestId('tectonic-custom-rows')).toHaveProp('value', '9')
  expect(screen.getByTestId('tectonic-custom-cols')).toHaveProp('value', '7')
})

const sheetScrolls = () => screen.UNSAFE_getByType(ScrollView).props.scrollEnabled

it('resizes from the drag handle and holds the sheet still while the finger is on it', () => {
  render(<Harness />)
  const gesture = screen.getByTestId('gesture-detector', { includeHiddenElements: true }).props.gesture as {
    config: {
      onStart(): void
      onUpdate(event: { translationX: number; translationY: number }): void
      onFinalize(): void
    }
  }
  act(() => gesture.config.onStart())
  expect(sheetScrolls()).toBe(false)
  act(() => gesture.config.onUpdate({ translationX: 500, translationY: 500 }))
  expect(screen.getByTestId('tectonic-custom-size-label')).toHaveTextContent('50')
  expect(screen.getByTestId('tectonic-custom-cols-label')).toHaveTextContent('50')
  act(() => gesture.config.onFinalize())
  expect(sheetScrolls()).toBe(true)
})

it.each(['tectonic-custom-cancel', 'tectonic-custom-start'])(
  'lets the sheet scroll again when %s closes it during a drag',
  (button) => {
    render(<Harness />)
    const gesture = screen.getByTestId('gesture-detector', { includeHiddenElements: true }).props.gesture as {
      config: { onStart(): void }
    }
    act(() => gesture.config.onStart())
    fireEvent.press(screen.getByTestId(button))
    expect(sheetScrolls()).toBe(true)
  },
)

it('shows the generator error message while keeping values', () => {
  render(
    <Harness
      initial={{ rows: 2, cols: 2, maxRegionChoice: 9, level: 'expert' }}
      error="No grid could be made for these settings. Try another size or region size."
    />,
  )
  expect(screen.getByTestId('tectonic-custom-error')).toHaveTextContent(/No grid could be made/)
  expect(screen.getByTestId('tectonic-custom-size-label')).toHaveTextContent('2')
  expect(screen.getByTestId('tectonic-custom-region-9')).toBeSelected()
})

it('speaks Dutch', () => {
  render(<Harness locale="nl" />)
  expect(screen.getByText('Aangepast spel')).toBeTruthy()
  expect(screen.getByText('Gebiedsgrootte, tot')).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-region-5')).toBeSelected()
  expect(screen.getByText('Starten')).toBeTruthy()
})

it('keeps the room of both errors before they show, so the sheet does not change height', () => {
  render(<Harness />)
  expect(screen.queryByTestId('tectonic-custom-error')).toBeNull()
  expect(screen.queryByTestId('tectonic-custom-size-error')).toBeNull()
  expect(screen.getByText(/No grid could be made/, { includeHiddenElements: true })).toBeTruthy()
  expect(screen.getByText(/2 to 50/, { includeHiddenElements: true })).toBeTruthy()
})
