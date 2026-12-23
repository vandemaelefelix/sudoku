import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { IntlProvider } from 'react-intl'
import { StyleSheet } from 'react-native'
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

it('shows the drag grid, dimensions label, default region size, rising difficulty bars and Start', () => {
  render(<Harness />)
  expect(screen.getByTestId('tectonic-custom-grid-box', { includeHiddenElements: true })).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-handle', { includeHiddenElements: true })).toBeTruthy()
  expect(screen.getByText('8 × 7')).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 5')
  for (const level of ['easy', 'medium', 'hard', 'expert']) {
    expect(screen.getByTestId(`tectonic-custom-level-${level}`)).toBeTruthy()
  }
  expect(screen.getByTestId('tectonic-custom-start')).toBeTruthy()
})

it('shows the generator default region size (6) when a side is over 12 before the player chooses one', () => {
  render(<Harness />)
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '13')
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 6')
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '12')
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 5')
})

it('keeps the player chosen region size even when crossing side 12', () => {
  render(<Harness />)
  fireEvent.press(screen.getByTestId('tectonic-custom-region-7'))
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 7')
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '15')
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 7')
})

it('keeps cells 1 to 4 filled when tapping cells 1 to 3', () => {
  const onStart = jest.fn()
  render(<Harness onStart={onStart} />)
  fireEvent.press(screen.getByTestId('tectonic-custom-region-2', { includeHiddenElements: true }))
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 4')
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenCalledWith({ rows: 8, cols: 7, maxRegionSize: 4, level: 'medium' })
})

it('does not offer maximum region size 4 on a grid over 64 cells', () => {
  const onStart = jest.fn()
  render(<Harness initial={{ rows: 11, cols: 9, maxRegionChoice: null, level: 'medium' }} onStart={onStart} />)
  fireEvent.press(screen.getByTestId('tectonic-custom-region-4', { includeHiddenElements: true }))
  expect(screen.queryByRole('button', { name: 'Up to 4' })).toBeNull()
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenCalledWith({ rows: 11, cols: 9, maxRegionSize: 5, level: 'medium' })
})

it('raises a chosen 4 to 5 when the grid grows over 64 cells, also from remembered settings', () => {
  const onStart = jest.fn()
  render(<Harness initial={{ rows: 8, cols: 8, maxRegionChoice: 4, level: 'medium' }} onStart={onStart} />)
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 4')
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '9')
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 5')
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenLastCalledWith({ rows: 9, cols: 8, maxRegionSize: 5, level: 'medium' })
})

it('keeps the sheet below the top inset and lets it shrink, so that it scrolls', () => {
  render(<Harness />)
  const style = StyleSheet.flatten(screen.getByTestId('tectonic-custom-sheet').props.style)
  expect(style).toMatchObject({ flexShrink: 1, marginTop: expect.any(Number) })
})

it('refuses typed rows or cols outside 2 to 25 and disables Start', () => {
  const onStart = jest.fn()
  render(<Harness onStart={onStart} />)
  fireEvent.press(screen.getByTestId('tectonic-custom-size-label'))
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '1')
  expect(screen.getByTestId('tectonic-custom-size-error')).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-start')).toBeDisabled()
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '26')
  expect(screen.getByTestId('tectonic-custom-start')).toBeDisabled()
  fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '25')
  fireEvent.changeText(screen.getByTestId('tectonic-custom-cols'), '2')
  fireEvent.press(screen.getByTestId('tectonic-custom-level-hard'))
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenCalledWith({ rows: 25, cols: 2, maxRegionSize: 6, level: 'hard' })
})

it('snaps dragged grid handle to whole cells and plays a light haptic per step', () => {
  const onStart = jest.fn()
  render(<Harness onStart={onStart} />)
  const detectors = screen.getAllByTestId('gesture-detector', { includeHiddenElements: true })
  const config = (
    detectors[0]!.props.gesture as {
      config: Record<string, (e?: { translationX: number; translationY: number }) => void>
    }
  ).config
  const step = 180 / 25
  act(() => {
    config.onStart?.()
    config.onUpdate?.({ translationX: step * 2, translationY: step * 3 })
  })
  expect(playHaptic).toHaveBeenCalledWith('tap')
  expect(screen.getByText('11 × 9')).toBeTruthy()
  fireEvent.press(screen.getByTestId('tectonic-custom-start'))
  expect(onStart).toHaveBeenCalledWith({ rows: 11, cols: 9, maxRegionSize: 5, level: 'medium' })
})

it('shows the generator error message while keeping values', () => {
  render(
    <Harness
      initial={{ rows: 2, cols: 2, maxRegionChoice: 9, level: 'expert' }}
      error="No grid could be made for these settings. Try another size or region size."
    />,
  )
  expect(screen.getByTestId('tectonic-custom-error')).toHaveTextContent(/No grid could be made/)
  expect(screen.getByText('2 × 2')).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('up to 9')
})

it('speaks Dutch', () => {
  render(<Harness locale="nl" />)
  expect(screen.getByText('Aangepast spel')).toBeTruthy()
  expect(screen.getByText('Gebiedsgrootte')).toBeTruthy()
  expect(screen.getByTestId('tectonic-custom-region-label')).toHaveTextContent('tot 5')
  expect(screen.getByText('Starten')).toBeTruthy()
})

it('keeps the room of both errors before they show, so the sheet does not change height', () => {
  render(<Harness />)
  expect(screen.queryByTestId('tectonic-custom-error')).toBeNull()
  expect(screen.queryByTestId('tectonic-custom-size-error')).toBeNull()
  expect(screen.getByText(/No grid could be made/, { includeHiddenElements: true })).toBeTruthy()
  expect(screen.getByText(/2 to 25/, { includeHiddenElements: true })).toBeTruthy()
})
