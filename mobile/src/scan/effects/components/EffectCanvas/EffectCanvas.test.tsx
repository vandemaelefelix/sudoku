import { createPicture } from '@shopify/react-native-skia'
import { render, screen } from '@testing-library/react-native'
import { type SharedValue, useFrameCallback, useReducedMotion } from 'react-native-reanimated'
import type { CaptureFrame, CaptureSession } from '@/scan/hooks/useCaptureSession'
import { transitionAt } from '@/scan/utils/transition.utils'
import { EffectCanvas } from './EffectCanvas'
import * as engine from '@/scan/effects/engine'
import * as drawKit from '@/scan/effects/kit'
import { cobalt } from '@/theme/themes/cobalt'
import { forest } from '@/theme/themes/forest'
import type { Quad, ViewSize } from '@/utils/geometry.utils'
import { GRID, VIEW } from '@/scan/effects/effect.testkit'

const frameCallback = jest.mocked(useFrameCallback)
const picture = jest.mocked(createPicture)
const reducedMotion = jest.mocked(useReducedMotion)

/** A shared value stand-in. get() reads value, so a test can change value between frames with Object.assign. */
function shared<T>(value: T) {
  const holder = {
    value,
    get: () => holder.value,
    set: jest.fn((next: T) => {
      holder.value = next
    }),
  }
  return holder as unknown as SharedValue<T>
}

/** Runs the last registered frame callback at time t (seconds). */
function tick(t: number) {
  const callback = frameCallback.mock.calls.at(-1)![0]
  callback({ timestamp: t * 1000, timeSincePreviousFrame: 16, timeSinceFirstFrame: t * 1000 })
}

/** Draws the last recorded picture into a fake canvas. */
function lastFrame() {
  const draw = picture.mock.calls.at(-1)![0]
  const canvas = { drawAtlas: jest.fn(), drawPath: jest.fn() }
  draw(canvas as never)
  return canvas
}

/** The position and size of each dot in the atlas call. */
function dotsOf(canvas: ReturnType<typeof lastFrame>): unknown[] {
  return canvas.drawAtlas.mock.calls[0][2]
}

/** The part of the capture session that the overlay reads. */
function sessionOf(over: Partial<Pick<CaptureSession, 'startCapture' | 'stepClock' | 'captureFrame'>> = {}) {
  return {
    startCapture: jest.fn(),
    stepClock: jest.fn(),
    captureFrame: constant<CaptureFrame | null>(null),
    ...over,
  }
}

function renderCanvas(view: ViewSize, outline: Quad | null = null) {
  const props = {
    outline: shared(outline),
    view: shared(view),
    frameQuad: shared<Quad | null>(null),
    session: sessionOf(),
  }
  render(<EffectCanvas {...props} />)
  return props
}

beforeEach(() => {
  reducedMotion.mockReturnValue(false)
})

describe('EffectCanvas', () => {
  it('draws on a canvas that ignores touches', () => {
    renderCanvas(VIEW)
    expect(screen.getByTestId('skia-canvas').props.pointerEvents).toBe('none')
    expect(screen.getByTestId('skia-picture')).toBeTruthy()
  })

  it('makes the draw kit with the box-line ink of the theme', () => {
    const make = jest.spyOn(drawKit, 'makeDrawKit')
    renderCanvas(VIEW)
    expect(make).toHaveBeenCalledWith(cobalt.components.grid.boxLine)
    make.mockRestore()
  })

  it('makes a new kit with the new ink when the theme changes', () => {
    const make = jest.spyOn(drawKit, 'makeDrawKit')
    // The mock module itself: a namespace import gets a Babel interop copy that the component does not read.
    const unistyles = jest.requireMock<typeof import('react-native-unistyles')>('react-native-unistyles')
    const theming = jest.spyOn(unistyles, 'useUnistyles')
    const props = renderCanvas(VIEW)
    expect(make).toHaveBeenCalledTimes(1)
    theming.mockReturnValue({ theme: forest, rt: unistyles.UnistylesRuntime } as never)
    screen.rerender(<EffectCanvas {...props} />)
    expect(make).toHaveBeenCalledTimes(2)
    expect(make).toHaveBeenLastCalledWith(forest.components.grid.boxLine)
    theming.mockRestore()
    make.mockRestore()
  })

  it('waits for the view size', () => {
    renderCanvas({ width: 0, height: 0 })
    picture.mockClear()
    tick(1)
    expect(picture).not.toHaveBeenCalled()
  })

  it('draws the dots of the view after the first frame', () => {
    renderCanvas(VIEW)
    tick(1)
    expect(dotsOf(lastFrame())).toHaveLength(312)
  })

  it('makes new dots when the view size changes', () => {
    const props = renderCanvas(VIEW)
    tick(1)
    Object.assign(props.view, { value: { width: 804, height: 874 } })
    tick(1.1)
    expect(dotsOf(lastFrame()).length).toBeGreaterThan(312)
  })

  it('holds the dots still under Reduce Motion', () => {
    reducedMotion.mockReturnValue(true)
    renderCanvas(VIEW)
    tick(1)
    const before = dotsOf(lastFrame())
    tick(5)
    expect(dotsOf(lastFrame())).toEqual(before)
  })

  it('logs the frame rate', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    renderCanvas(VIEW)
    for (let i = 0; i <= 62; i++) tick(1 + i / 60)
    await Promise.resolve()
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^\[fx\] gathering-dots \d+\.\d fps, overlay \d+\.\d\d ms$/))
    log.mockRestore()
  })
})

/** A shared value that gives a new quad object per read, as the camera gives one per detection. */
function fresh(quad: Quad): SharedValue<Quad | null> {
  const copy = () => quad.map((p) => ({ ...p })) as Quad
  return { get: copy, value: copy() } as unknown as SharedValue<Quad | null>
}
function constant<T>(value: T): SharedValue<T> {
  return { get: () => value, value } as unknown as SharedValue<T>
}

describe('lock-on', () => {
  const NORMALISED: Quad = [
    { x: 0.2, y: 0.3 },
    { x: 0.8, y: 0.3 },
    { x: 0.8, y: 0.65 },
    { x: 0.2, y: 0.65 },
  ]
  it('starts the capture once, with the normalised quad and the automatic source, when the scene locks on', async () => {
    // Three seconds of frames make the development frame-rate log fire.
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    const startCapture = jest.fn()
    render(
      <EffectCanvas
        outline={fresh(GRID)}
        view={constant(VIEW)}
        frameQuad={constant<Quad | null>(NORMALISED)}
        session={sessionOf({ startCapture })}
      />,
    )
    const callback = frameCallback.mock.calls.at(-1)![0]
    for (let ms = 0; ms <= 3000; ms += 1000 / 60) callback({ timestamp: ms } as never)
    // The worklets mock runs scheduleOnRN in a microtask.
    await new Promise((resolve) => setImmediate(resolve))
    expect(startCapture).toHaveBeenCalledTimes(1)
    expect(startCapture).toHaveBeenCalledWith(NORMALISED, 'auto')
    log.mockRestore()
  })
})

const lockLines = (log: jest.SpyInstance) =>
  log.mock.calls.map((call) => String(call[0])).filter((line) => line.startsWith('[lock] '))

describe('the lock log', () => {
  it('logs the lock-on rules four times per second in the live phase', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    render(
      <EffectCanvas
        outline={fresh(GRID)}
        view={constant(VIEW)}
        frameQuad={constant<Quad | null>(null)}
        session={sessionOf()}
      />,
    )
    const callback = frameCallback.mock.calls.at(-1)![0]
    for (let ms = 0; ms < 2000; ms += 1000 / 60) callback({ timestamp: ms } as never)
    await new Promise((resolve) => setImmediate(resolve))
    const lines = lockLines(log)
    expect(lines.length).toBeGreaterThanOrEqual(7)
    expect(lines.length).toBeLessThanOrEqual(9)
    expect(lines.at(-1)).toMatch(
      /^\[lock\] grid yes, steady (yes|no) \(motion \d\.\d\d, speed \d+\.\d pt\/s\), drift \d+\.\d pt\/s moving (yes|no)/,
    )
    log.mockRestore()
  })

  it('logs that the capture does not start when the scene locks on without a frame quad', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    const startCapture = jest.fn()
    render(
      <EffectCanvas
        outline={fresh(GRID)}
        view={constant(VIEW)}
        frameQuad={constant<Quad | null>(null)}
        session={sessionOf({ startCapture })}
      />,
    )
    const callback = frameCallback.mock.calls.at(-1)![0]
    for (let ms = 0; ms <= 3000; ms += 1000 / 60) callback({ timestamp: ms } as never)
    await new Promise((resolve) => setImmediate(resolve))
    expect(startCapture).not.toHaveBeenCalled()
    expect(lockLines(log)).toContain('[lock] locked, but frameQuad is null: startCapture not called')
    log.mockRestore()
  })

  it('does not log the lock-on rules in the capture phase', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    const value = shared<CaptureFrame | null>(null)
    render(
      <EffectCanvas
        outline={fresh(GRID)}
        view={constant(VIEW)}
        frameQuad={constant<Quad | null>(null)}
        session={sessionOf({ captureFrame: value })}
      />,
    )
    const callback = frameCallback.mock.calls.at(-1)![0]
    callback({ timestamp: 0 } as never)
    Object.assign(value, { value: { quad: GRID, grid: GRID, channels: transitionAt(0.2, false) } })
    // The first frame logs in the live phase. The worklets mock delivers it in a microtask, so wait before the clear.
    await new Promise((resolve) => setImmediate(resolve))
    log.mockClear()
    for (let ms = 1000 / 60; ms < 2000; ms += 1000 / 60) callback({ timestamp: ms } as never)
    await new Promise((resolve) => setImmediate(resolve))
    expect(lockLines(log)).toEqual([])
    log.mockRestore()
  })
})

// The spy comes before render: the frame worklet captures advanceCapture when it is created.
const advanceCaptureSpy = () => jest.spyOn(engine, 'advanceCapture')

describe('the clock step', () => {
  it('runs first in each frame, with the timestamp in milliseconds, before the overlay reads the capture', () => {
    const order: string[] = []
    const captureFrame = shared<CaptureFrame | null>(null)
    const read = captureFrame.get
    Object.assign(captureFrame, {
      get: () => {
        order.push('capture')
        return read()
      },
    })
    const stepClock = jest.fn(() => order.push('clock'))
    render(
      <EffectCanvas
        outline={shared<Quad | null>(GRID)}
        view={shared(VIEW)}
        frameQuad={shared<Quad | null>(null)}
        session={sessionOf({ captureFrame, stepClock })}
      />,
    )
    tick(2)
    expect(stepClock).toHaveBeenCalledWith(2000)
    expect(order.slice(0, 2)).toEqual(['clock', 'capture'])
  })

  it('runs before the view has a size', () => {
    const stepClock = jest.fn()
    render(
      <EffectCanvas
        outline={shared<Quad | null>(null)}
        view={shared({ width: 0, height: 0 })}
        frameQuad={shared<Quad | null>(null)}
        session={sessionOf({ stepClock })}
      />,
    )
    tick(1)
    expect(stepClock).toHaveBeenCalledTimes(1)
  })
})

describe('the capture phase', () => {
  const flat: Quad = [
    { x: 16, y: 120 },
    { x: 386, y: 120 },
    { x: 386, y: 490 },
    { x: 16, y: 490 },
  ]

  it('rides the capture quad and never starts a capture while the session has a frame', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    const capture = advanceCaptureSpy()
    const startCapture = jest.fn()
    const channels = transitionAt(0.2, false)
    const value = shared<CaptureFrame | null>(null)
    render(
      <EffectCanvas
        outline={fresh(GRID)}
        view={constant(VIEW)}
        frameQuad={constant<Quad | null>(GRID)}
        session={sessionOf({ startCapture, captureFrame: value })}
      />,
    )
    const callback = frameCallback.mock.calls.at(-1)![0]
    callback({ timestamp: 0 } as never)
    Object.assign(value, { value: { quad: flat, grid: flat, channels } })
    for (let ms = 1000 / 60; ms <= 3000; ms += 1000 / 60) callback({ timestamp: ms } as never)
    await new Promise((resolve) => setImmediate(resolve))
    expect(startCapture).not.toHaveBeenCalled()
    expect(capture).toHaveBeenCalled()
    const [, quad, , passed] = capture.mock.calls.at(-1)!
    expect(quad).toBe(flat)
    expect(passed).toBe(channels)
    capture.mockRestore()
    log.mockRestore()
  })

  it('runs the live phase while the session has no frame', () => {
    const capture = advanceCaptureSpy()
    render(
      <EffectCanvas
        outline={constant<Quad | null>(GRID)}
        view={constant(VIEW)}
        frameQuad={constant<Quad | null>(null)}
        session={sessionOf()}
      />,
    )
    tick(1)
    tick(1 + 1 / 60)
    expect(capture).not.toHaveBeenCalled()
    capture.mockRestore()
  })
})
