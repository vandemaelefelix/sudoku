import { createPicture, type SkImage } from '@shopify/react-native-skia'
import { render, screen } from '@testing-library/react-native'
import { PixelRatio } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { TransitionCanvas } from './TransitionCanvas'
import type { CaptureFrame } from '@/scan/hooks/useCaptureSession'
import { drawGridLines } from '@/scan/utils/correction.utils'
import { transitionAt } from '@/scan/utils/transition.utils'
import type { Quad } from '@/utils/geometry.utils'
import { plainLattice } from '@/scan/effects/common/lattice'

jest.mock('@/scan/utils/correction.utils', () => {
  const actual = jest.requireActual<typeof import('@/scan/utils/correction.utils')>('@/scan/utils/correction.utils')
  return { ...actual, drawGridLines: jest.fn() }
})

const QUAD: Quad = [
  { x: 40, y: 100 },
  { x: 360, y: 100 },
  { x: 360, y: 420 },
  { x: 40, y: 420 },
]

function Harness({ crossFade }: { crossFade: boolean }) {
  const captureFrame = useSharedValue<CaptureFrame | null>({
    quad: QUAD,
    grid: QUAD,
    channels: transitionAt(0.4, crossFade),
    crossFade,
  })
  const image = useSharedValue<SkImage | null>({ width: () => 900, height: () => 1600 } as unknown as SkImage)
  const view = useSharedValue({ width: 402, height: 874 })
  const locked: Quad = [
    { x: 0.2, y: 0.2 },
    { x: 0.8, y: 0.2 },
    { x: 0.8, y: 0.8 },
    { x: 0.2, y: 0.8 },
  ]
  return (
    <TransitionCanvas
      session={{ captureFrame, image, quad: locked, crossFade, shimmer: useSharedValue({ level: 0, phase: 0 }) }}
      view={view}
      side={320}
    />
  )
}

function Lattice() {
  const captureFrame = useSharedValue<CaptureFrame | null>({
    quad: QUAD,
    grid: QUAD,
    channels: transitionAt(1, false),
    crossFade: false,
  })
  const image = useSharedValue<SkImage | null>(null)
  const view = useSharedValue({ width: 402, height: 874 })
  const session = { captureFrame, image, quad: null, crossFade: false, shimmer: useSharedValue({ level: 0, phase: 0 }) }
  return <TransitionCanvas session={session} view={view} side={320} lattice={plainLattice(4, 6)} />
}

it.each([false, true])('draws one picture over the view (cross-fade %s)', (crossFade) => {
  render(<Harness crossFade={crossFade} />)
  expect(screen.getByTestId('transition-canvas').props.pointerEvents).toBe('none')
  expect(screen.getByTestId('skia-picture')).toBeTruthy()
  expect(createPicture).toHaveBeenCalled()
})

it('takes the lattice of the scan', () => {
  render(<Lattice />)
  expect(screen.getByTestId('skia-picture')).toBeTruthy()
})

function Shimmering() {
  const captureFrame = useSharedValue<CaptureFrame | null>({
    quad: QUAD,
    grid: QUAD,
    channels: transitionAt(0.7, false),
    crossFade: false,
  })
  const image = useSharedValue<SkImage | null>(null)
  const view = useSharedValue({ width: 402, height: 874 })
  const shimmer = useSharedValue({ level: 1, phase: 0.5 })
  return (
    <TransitionCanvas
      session={{ captureFrame, image, quad: null, crossFade: false, shimmer }}
      view={view}
      side={320}
      lattice={plainLattice(4, 6)}
    />
  )
}

it('draws the shimmer over the grid while the results gate holds', () => {
  const canvas = {
    save: jest.fn(),
    restore: jest.fn(),
    clipPath: jest.fn(),
    drawRect: jest.fn(),
    drawPath: jest.fn(),
    drawLine: jest.fn(),
    drawImageRect: jest.fn(),
    concat: jest.fn(),
    drawImage: jest.fn(),
    saveLayer: jest.fn(),
  }
  jest.mocked(createPicture).mockImplementation(((draw: (c: unknown) => void) => {
    draw(canvas)
    return {}
  }) as never)
  render(<Shimmering />)
  // The shimmer clips to the grid and fills the bounds of the grid.
  expect(canvas.clipPath).toHaveBeenCalled()
  expect(canvas.drawRect).toHaveBeenCalled()
})

function Dense() {
  const captureFrame = useSharedValue<CaptureFrame | null>({
    quad: QUAD,
    grid: QUAD,
    channels: transitionAt(1, false),
    crossFade: false,
  })
  const image = useSharedValue<SkImage | null>(null)
  const view = useSharedValue({ width: 402, height: 874 })
  const session = { captureFrame, image, quad: null, crossFade: false, shimmer: useSharedValue({ level: 0, phase: 0 }) }
  // 20 columns of 17 points inside a frame of 2 points on each side.
  return <TransitionCanvas session={session} view={view} side={344} lattice={plainLattice(20, 20)} />
}

// The correction board takes over from this canvas, so both draw the same widths (BoardLines).
it('narrows the lines of a grid with small cells', () => {
  jest.spyOn(PixelRatio, 'get').mockReturnValue(2)
  jest.mocked(createPicture).mockImplementation(((draw: (c: unknown) => void) => {
    draw({ drawPath: jest.fn() })
    return {}
  }) as never)
  render(<Dense />)
  const style = jest.mocked(drawGridLines).mock.lastCall![4]
  expect(style).toMatchObject({ frameWidth: 2, boxWidth: 1, cellWidth: 0.5 })
  jest.restoreAllMocks()
})
