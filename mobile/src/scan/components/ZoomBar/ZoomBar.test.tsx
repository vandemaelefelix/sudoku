import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { type SharedValue, useAnimatedReaction } from 'react-native-reanimated'
import { zoomPresets } from '@/scan/utils/zoom.utils'
import { ZoomBar } from './ZoomBar'

const shared = (value: number) => ({ get: () => value, value }) as SharedValue<number>
const presets = zoomPresets({ min: 1, max: 100 }, 0.5, [])

it('shows the zoom of this moment on the highlighted preset', () => {
  render(<ZoomBar presets={presets} zoom={shared(3.4)} target={shared(3.4)} multiplier={0.5} onSelect={jest.fn()} />)
  expect(screen.getByTestId('zoom-preset-1')).toHaveTextContent('1.7×')
  expect(screen.getByTestId('zoom-preset-1').props.accessibilityState).toEqual({ selected: true })
  expect(screen.getByTestId('zoom-preset-0')).toHaveTextContent('0.5')
  expect(screen.getByLabelText('Zoom 2×')).toBeTruthy()
})

it('gives the raw factor of the tapped preset', () => {
  const onSelect = jest.fn()
  render(<ZoomBar presets={presets} zoom={shared(2)} target={shared(2)} multiplier={0.5} onSelect={onSelect} />)
  fireEvent.press(screen.getByTestId('zoom-preset-2'))
  expect(onSelect).toHaveBeenCalledWith(4)
})

it('renders nothing without presets', () => {
  render(<ZoomBar presets={[]} zoom={shared(1)} target={shared(1)} multiplier={1} onSelect={jest.fn()} />)
  expect(screen.queryByTestId('zoom-bar')).toBeNull()
})

it('highlights the asked preset at once, while its text follows the preview', async () => {
  const zoom = { value: 2, get: () => 2 }
  render(
    <ZoomBar
      presets={presets}
      zoom={zoom as SharedValue<number>}
      target={shared(4)}
      multiplier={0.5}
      onSelect={jest.fn()}
    />,
  )
  expect(screen.getByTestId('zoom-preset-2')).toHaveTextContent('1×')
  zoom.value = 3
  const [prepare, react] = jest.mocked(useAnimatedReaction).mock.calls.at(-1)!
  await act(async () => react(prepare(), null))
  expect(screen.getByTestId('zoom-preset-2')).toHaveTextContent('1.5×')
  expect(screen.getByTestId('zoom-preset-2').props.accessibilityState).toEqual({ selected: true })
})
