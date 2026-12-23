import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Modal, StyleSheet, Text } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { cobalt } from '@/theme/themes/cobalt'
import { BottomSheet } from './BottomSheet'

const reanimated = jest.requireMock<typeof import('react-native-reanimated')>('react-native-reanimated')

type Props = Partial<Parameters<typeof BottomSheet>[0]>

const sheet = ({ children = <Text>body</Text>, ...props }: Props = {}) => (
  <BottomSheet visible title="Title" testID="sheet" backdropTestID="backdrop" {...props}>
    {children}
  </BottomSheet>
)

const backdrop = () => screen.queryByTestId('backdrop', { includeHiddenElements: true })

// Holds the end of each animation, so a test sees the sheet while it moves.
function holdAnimations() {
  const ends: ((finished?: boolean) => void)[] = []
  jest.spyOn(reanimated, 'withTiming').mockImplementation((toValue, _config, callback) => {
    if (callback) ends.push(callback)
    return toValue
  })
  return () =>
    act(() => {
      ends.splice(0).forEach((end) => end(true))
      jest.runAllTicks()
    })
}

beforeEach(() => jest.useFakeTimers())

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
  jest.mocked(useReducedMotion).mockReturnValue(false)
})

it('is square, edge to edge, with an accent line on top', () => {
  render(sheet())
  const style = StyleSheet.flatten(screen.getByTestId('sheet').props.style)
  expect(style).toMatchObject({ width: '100%', borderTopWidth: 1.5, borderTopColor: cobalt.colors.accent })
  expect(style.borderTopLeftRadius).toBeUndefined()
  expect(style.borderRadius).toBeUndefined()
  expect(screen.getByTestId('sheet').props.accessibilityViewIsModal).toBe(true)
  expect(screen.getByRole('header', { name: 'Title' })).toBeTruthy()
})

it('closes on a tap outside, on the back button and on the escape gesture', () => {
  const onClose = jest.fn()
  render(sheet({ onClose }))
  fireEvent.press(backdrop()!)
  act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose())
  act(() => screen.getByTestId('sheet').props.onAccessibilityEscape())
  expect(onClose).toHaveBeenCalledTimes(3)
})

it('has nothing to tap outside when an answer is required', () => {
  render(sheet())
  expect(backdrop()).toBeNull()
  expect(screen.getByTestId('sheet').props.onAccessibilityEscape).toBeUndefined()
})

it('keeps its content while it moves down, then closes', () => {
  const end = holdAnimations()
  const onClosed = jest.fn()
  const view = render(sheet({ onClosed }))
  view.rerender(sheet({ onClosed, visible: false, title: '', children: <Text>gone</Text> }))
  expect(screen.getByText('body')).toBeTruthy()
  expect(screen.getByRole('header', { name: 'Title' })).toBeTruthy()
  expect(onClosed).not.toHaveBeenCalled()
  end()
  expect(screen.queryByText('body')).toBeNull()
  expect(onClosed).toHaveBeenCalledTimes(1)
})

it('closes at once without the close animation', () => {
  holdAnimations()
  const view = render(sheet())
  view.rerender(sheet({ visible: false, animateClose: false }))
  expect(screen.queryByText('body')).toBeNull()
})

it('opens and closes at once with Reduce Motion', () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  const timing = jest.spyOn(reanimated, 'withTiming')
  const onClosed = jest.fn()
  const view = render(sheet({ onClosed }))
  timing.mockClear()
  view.rerender(sheet({ onClosed, visible: false }))
  expect(timing).not.toHaveBeenCalled()
  expect(screen.queryByText('body')).toBeNull()
  expect(onClosed).toHaveBeenCalledTimes(1)
})

it('moves the VoiceOver focus to the title when the rise ends', () => {
  const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear()
  const end = holdAnimations()
  render(sheet())
  expect(focus).not.toHaveBeenCalled()
  end()
  expect(focus).toHaveBeenCalledWith(
    expect.objectContaining({ props: expect.objectContaining({ children: 'Title' }) }),
    'focus',
  )
})
