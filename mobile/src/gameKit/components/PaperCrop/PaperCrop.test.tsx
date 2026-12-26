import { act, render, screen, within } from '@testing-library/react-native'
import type { SkImage } from '@shopify/react-native-skia'
import type { SharedValue } from 'react-native-reanimated'
import { PaperCrop } from './PaperCrop'

const image = {} as SkImage
const drawn = () =>
  screen.getByTestId('skia-image').props as { x: SharedValue<number>; y: SharedValue<number>; width: number }

describe('PaperCrop', () => {
  it('shows an empty frame without an image, with the label', () => {
    render(<PaperCrop image={undefined} cols={3} rows={2} at={{ x: 0, y: 0 }} label="Cell" />)
    expect(screen.queryByTestId('skia-image')).toBeNull()
    expect(within(screen.getByTestId('paper-crop')).getByLabelText('Cell')).toBeTruthy()
  })

  it('puts the window on the image: the grid scales with the span', () => {
    render(<PaperCrop image={image} cols={3} rows={2} at={{ x: 1, y: 0.5 }} span={2} label="Edge" />)
    expect(drawn()).toMatchObject({ width: 96 })
    expect(drawn().x.get()).toBe(-32)
    expect(drawn().y.get()).toBe(-16)
  })

  it('draws the 4 corner dots by default, and the dots that it gets otherwise', () => {
    const { rerender } = render(<PaperCrop image={image} cols={3} rows={2} at={{ x: 0, y: 0 }} label="Cell" />)
    expect(screen.getByTestId('paper-crop').children).toHaveLength(5)
    rerender(
      <PaperCrop image={image} cols={3} rows={2} at={{ x: 0, y: 0 }} marks={[{ x: 0.5, y: 0.25 }]} label="Cell" />,
    )
    expect(screen.getByTestId('paper-crop').children).toHaveLength(2)
  })

  it('fades the paper around the clear band, on all 4 sides', () => {
    const clear = { x: 0.375, y: 0.25, width: 0.25, height: 0.5 }
    render(<PaperCrop image={image} cols={3} rows={2} at={{ x: 0, y: 0 }} clear={clear} side={64} label="Edge" />)
    const shades = screen.getAllByTestId('paper-crop-shade', { includeHiddenElements: true })
    expect(shades.map((shade) => shade.props.style[1])).toEqual([
      { left: 0, top: 0, width: 64, height: 16 },
      { left: 0, top: 48, width: 64, height: 16 },
      { left: 0, top: 16, width: 24, height: 32 },
      { left: 40, top: 16, width: 24, height: 32 },
    ])
  })

  it('jumps to a new place without animate, and when the span changes', () => {
    const { rerender } = render(<PaperCrop image={image} cols={3} rows={2} at={{ x: 0, y: 0 }} label="Cell" />)
    rerender(<PaperCrop image={image} cols={3} rows={2} at={{ x: 2, y: 1 }} label="Cell" />)
    expect(drawn().x.get()).toBe(-128)
    rerender(<PaperCrop image={image} cols={3} rows={2} at={{ x: 1, y: 0.5 }} span={2} animate label="Edge" />)
    expect(drawn().x.get()).toBe(-32)
    act(() => undefined)
  })
})
