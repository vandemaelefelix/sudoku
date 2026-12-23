import { fireEvent, render, screen } from '@testing-library/react-native'
import { zoomPresets } from '@/scan/utils/zoom.utils'
import { ZoomBar } from './ZoomBar'

const presets = zoomPresets({ min: 1, max: 100 }, 0.5, [])

it('shows the zoom of this moment on the highlighted preset', () => {
  render(<ZoomBar presets={presets} zoom={3.4} multiplier={0.5} onSelect={jest.fn()} />)
  expect(screen.getByTestId('zoom-preset-1')).toHaveTextContent('1.7×')
  expect(screen.getByTestId('zoom-preset-1').props.accessibilityState).toEqual({ selected: true })
  expect(screen.getByTestId('zoom-preset-0')).toHaveTextContent('0.5')
  expect(screen.getByLabelText('Zoom 2×')).toBeTruthy()
})

it('gives the raw factor of the tapped preset', () => {
  const onSelect = jest.fn()
  render(<ZoomBar presets={presets} zoom={2} multiplier={0.5} onSelect={onSelect} />)
  fireEvent.press(screen.getByTestId('zoom-preset-2'))
  expect(onSelect).toHaveBeenCalledWith(4)
})

it('renders nothing without presets', () => {
  render(<ZoomBar presets={[]} zoom={1} multiplier={1} onSelect={jest.fn()} />)
  expect(screen.queryByTestId('zoom-bar')).toBeNull()
})
