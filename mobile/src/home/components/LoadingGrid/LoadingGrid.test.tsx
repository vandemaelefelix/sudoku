import { fireEvent, render, screen } from '@testing-library/react-native'
import { IntlProvider } from 'react-intl'
import { Modal, StyleSheet } from 'react-native'
import { CATALOGUES } from '@/i18n/messages'
import { LoadingGrid } from './LoadingGrid'

it('renders nothing when target is null', () => {
  render(
    <IntlProvider locale="en" messages={CATALOGUES.en}>
      <LoadingGrid target={null} />
    </IntlProvider>,
  )
  expect(screen.queryByTestId('tectonic-loading-grid')).toBeNull()
})

it('renders the empty shimmer grid at the chosen size with no spinner or cancel button', () => {
  render(
    <IntlProvider locale="en" messages={CATALOGUES.en}>
      <LoadingGrid target={{ rows: 8, cols: 7, level: 'expert' }} />
    </IntlProvider>,
  )
  const overlay = screen.getByTestId('tectonic-loading-grid')
  expect(overlay).toHaveProp('accessibilityLabel', 'Making your 8 by 7 puzzle')
  expect(screen.getByText('Expert · 8 by 7')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  // Measure container so the Skia canvas mounts.
  fireEvent(screen.getByTestId('tectonic-loading-board'), 'layout', {
    nativeEvent: { layout: { width: 320, height: 400 } },
  })
  expect(screen.getByTestId('tectonic-loading-canvas')).toBeTruthy()
})

it('paints the background below its own box, for a window that is first too short', () => {
  render(
    <IntlProvider locale="en" messages={CATALOGUES.en}>
      <LoadingGrid target={{ rows: 8, cols: 7, level: 'expert' }} />
    </IntlProvider>,
  )
  const underlay = StyleSheet.flatten(screen.getByTestId('tectonic-loading-underlay').props.style)
  expect(underlay).toMatchObject({ position: 'absolute', top: '100%', left: 0, right: 0 })
})

// With fullScreen, iOS takes Home's view out of the window, and react-native-screens holds back the push under the cover.
it('covers the screen on iOS without taking it out of the window', () => {
  render(
    <IntlProvider locale="en" messages={CATALOGUES.en}>
      <LoadingGrid target={{ rows: 8, cols: 7, level: 'expert' }} />
    </IntlProvider>,
  )
  expect(screen.UNSAFE_getByType(Modal)).toHaveProp('presentationStyle', 'overFullScreen')
})
