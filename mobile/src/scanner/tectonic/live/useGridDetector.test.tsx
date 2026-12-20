import { renderHook } from '@testing-library/react-native'
import type { Frame } from 'react-native-vision-camera'
import { useResizer } from 'react-native-vision-camera-resizer'
import type { Cv } from '@/scanner/tectonic/cv/cv'
import { estimateLattice } from './estimateLattice'
import { findTectonicGrids, TECTONIC_FINDER } from './findTectonicGrids'
import { findGrids } from '@/scanner/findGrid'
import { SWITCH_FRAMES } from './latticeTrack'
import { type GridDetection, turnHalf } from '@/scanner/quad'
import { DETECT_HEIGHT, DETECT_WIDTH, LATTICE_STRIDE, useGridDetector } from './useGridDetector'
import type { Quad } from '@/utils/geometry.utils'

jest.mock('@/scanner/findGrid', () => ({ findGrids: jest.fn(() => []) }))
jest.mock('./findTectonicGrids', () => ({
  TECTONIC_FINDER: { name: 'tectonic' },
  // The Tectonic finder gives the same grids as the mocked Sudoku finder; the tests of its own check the finding.
  findTectonicGrids: jest.fn((_cv: unknown, pixels: Uint8Array, width: number, height: number) =>
    jest.requireMock<{ findGrids: typeof findGrids }>('@/scanner/findGrid').findGrids(pixels, width, height),
  ),
}))
jest.mock('./estimateLattice', () => ({ estimateLattice: jest.fn(() => null) }))

const resizerState = jest.mocked(useResizer)
const find = jest.mocked(findGrids)

function at<T>(items: ArrayLike<T>, index: number): T {
  const item = items[index]
  if (item === undefined) throw new RangeError(`no item at index ${index}`)
  return item
}
const trapezoid: Quad = [
  { x: 0.25, y: 0.125 },
  { x: 0.5, y: 0.125 },
  { x: 0.875, y: 0.5 },
  { x: 0.125, y: 0.5 },
]
const frame = { timestamp: 1, width: 1080, height: 1920, orientation: 'up' } as unknown as Frame

/** A square grid of side 0.5 of the frame width, centred at (0.5, cy) of an upright 9:16 frame. */
function stacked(cy: number): GridDetection {
  const h = (0.5 * 9) / 16 / 2
  const quad: Quad = [
    { x: 0.25, y: cy - h },
    { x: 0.75, y: cy - h },
    { x: 0.75, y: cy + h },
    { x: 0.25, y: cy + h },
  ]
  return { quad, score: 0.5 * 2 * h }
}

function frameAt(timestamp: number): Frame {
  return { timestamp, width: 1080, height: 1920, orientation: 'up' } as unknown as Frame
}

function givenState(state: 'loading' | 'error') {
  resizerState.mockReturnValue(
    (state === 'loading'
      ? { state, resizer: undefined, error: undefined }
      : { state, resizer: undefined, error: new Error('no Metal device') }) as ReturnType<typeof useResizer>,
  )
}

function givenResizer() {
  const resized = {
    width: DETECT_WIDTH,
    height: DETECT_HEIGHT,
    getPixelBuffer: jest.fn(() => new ArrayBuffer(DETECT_WIDTH * DETECT_HEIGHT * 3)),
    dispose: jest.fn(),
  }
  const resizer = { resize: jest.fn(() => resized) }
  resizerState.mockReturnValue({ state: 'ready', resizer, error: undefined } as unknown as ReturnType<
    typeof useResizer
  >)
  return { resizer, resized }
}

describe('useGridDetector', () => {
  it('asks for an upright 360 × 640 RGB image of the whole frame', () => {
    givenState('loading')
    renderHook(() => useGridDetector())
    expect(resizerState).toHaveBeenCalledWith({
      width: 360,
      height: 640,
      channelOrder: 'rgb',
      dataType: 'uint8',
      scaleMode: 'stretch',
      pixelLayout: 'interleaved',
    })
  })

  it('has no detector while the resizer loads', () => {
    givenState('loading')
    const { result } = renderHook(() => useGridDetector())
    expect(result.current).toBeUndefined()
  })

  it('finds the grid in the resized frame and disposes it', () => {
    const { resizer, resized } = givenResizer()
    const detection = stacked(0.5)
    find.mockReturnValueOnce([detection])
    const { result } = renderHook(() => useGridDetector())
    expect(result.current!(frame)).toEqual({ ...detection, switched: false })
    expect(resizer.resize).toHaveBeenCalledWith(frame)
    const [pixels, width, height] = at(find.mock.calls, 0)
    expect(pixels).toBeInstanceOf(Uint8Array)
    expect(pixels.length).toBe(360 * 640 * 3)
    expect([width, height]).toEqual([360, 640])
    expect(resized.dispose).toHaveBeenCalledTimes(1)
  })

  it.each(['left', 'right'] as const)('turns the quad back by 180 degrees for a %s frame', (orientation) => {
    givenResizer()
    find.mockReturnValueOnce([{ quad: trapezoid, score: 0.4 }])
    const { result } = renderHook(() => useGridDetector())
    const sideways = { timestamp: 1, width: 1920, height: 1080, orientation } as unknown as Frame
    expect(result.current!(sideways)).toEqual({ quad: turnHalf(trapezoid), score: 0.4, switched: false })
  })

  it.each(['up', 'right'] as const)(
    'shows the live lattice estimate in upright frame coords for a %s frame',
    (orientation) => {
      givenResizer()
      // The quad in the resized pixels (upside down for a sideways frame) and a 1x1 lattice on its corners, row-major.
      const crossings = Float32Array.from(
        [trapezoid[0], trapezoid[1], trapezoid[3], trapezoid[2]].flatMap((p) => [p.x, p.y]),
      )
      const estimate = jest.mocked(estimateLattice).mockReturnValue({ rows: 1, cols: 1, crossings, confidence: 0.9 })
      find.mockReturnValue([{ quad: trapezoid, score: 0.4 }])
      const { result } = renderHook(() => useGridDetector({} as Cv))
      let grid = null
      for (let i = 0; i < SWITCH_FRAMES; i++)
        grid = result.current!({ width: 1920, height: 1080, orientation, timestamp: 1 + i / 30 } as unknown as Frame)
      find.mockReset()
      expect(at(estimate.mock.calls, 0)[2]).toEqual(trapezoid)
      const upright = orientation === 'up' ? trapezoid : turnHalf(trapezoid)
      expect(grid!.quad).toEqual(upright)
      const shown = grid!.lattice!
      expect([shown.rows, shown.cols]).toEqual([1, 1])
      const expected = [upright[0], upright[1], upright[3], upright[2]].flatMap((p) => [p.x, p.y])
      Array.from(shown.crossings).forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 5))
      Array.from(shown.unit).forEach((v, i) => expect(v).toBeCloseTo([0, 0, 1, 0, 0, 1, 1, 1][i]!, 5))
    },
  )

  it('finds the grid with the Tectonic finder when it has a Cv, and with the Sudoku finder when it has none', () => {
    givenResizer()
    find.mockReturnValue([])
    const cv = {} as Cv
    renderHook(() => useGridDetector(cv)).result.current!(frame)
    expect(findTectonicGrids).toHaveBeenCalledWith(cv, expect.any(Uint8Array), 360, 640, TECTONIC_FINDER)
    jest.mocked(findTectonicGrids).mockClear()
    renderHook(() => useGridDetector()).result.current!(frame)
    expect(findTectonicGrids).not.toHaveBeenCalled()
  })

  it('runs the lattice estimate on the first frames of a lock and then on every few frames, and keeps showing it in between', () => {
    givenResizer()
    const crossings = Float32Array.from(
      [trapezoid[0], trapezoid[1], trapezoid[3], trapezoid[2]].flatMap((p) => [p.x, p.y]),
    )
    const estimate = jest
      .mocked(estimateLattice)
      .mockReset()
      .mockReturnValue({ rows: 1, cols: 1, crossings, confidence: 0.9 })
    find.mockReset().mockReturnValue([{ quad: trapezoid, score: 0.4 }])
    const { result } = renderHook(() => useGridDetector({} as Cv))
    const shown: boolean[] = []
    for (let i = 0; i < 40; i++) shown.push(result.current!(frameAt(1 + i / 30))?.lattice != null)
    // The warm-up frames, then one estimate per LATTICE_STRIDE frames.
    expect(estimate.mock.calls.length).toBeLessThanOrEqual(2 * SWITCH_FRAMES + Math.ceil(40 / LATTICE_STRIDE))
    expect(estimate.mock.calls.length).toBeGreaterThan(SWITCH_FRAMES)
    expect(shown.slice(2 * SWITCH_FRAMES).every(Boolean)).toBe(true)
    find.mockReset()
  })

  it('keeps the grid when the lattice estimate throws', () => {
    givenResizer()
    jest.mocked(estimateLattice).mockImplementation(() => {
      throw new Error('no opencv')
    })
    find.mockReturnValueOnce([{ quad: trapezoid, score: 0.4 }])
    const { result } = renderHook(() => useGridDetector({} as Cv))
    expect(result.current!(frame)).toEqual({ quad: trapezoid, score: 0.4, switched: false, lattice: null })
    jest.mocked(estimateLattice).mockReset()
  })

  it('keeps the grid it aims at on a page with three equal grids, whatever their order', () => {
    givenResizer()
    const grids = [stacked(0.2), stacked(0.5), stacked(0.8)]
    const { result } = renderHook(() => useGridDetector())
    for (let i = 0; i < 30; i++) {
      // findGrids gives the largest first, and three equal grids come in any order.
      find.mockReturnValueOnce(i % 2 === 0 ? grids : [...grids].reverse())
      const chosen = result.current!(frameAt(1 + i / 30))
      expect(chosen?.quad).toEqual(stacked(0.5).quad)
    }
  })

  it('reports the frame of a switch to the grid the phone now aims at', () => {
    givenResizer()
    const { result } = renderHook(() => useGridDetector())
    find.mockReturnValueOnce([stacked(0.2)])
    result.current!(frameAt(1))
    const switched: boolean[] = []
    for (let i = 1; i <= 15; i++) {
      find.mockReturnValueOnce([stacked(0.15), stacked(0.5)])
      switched.push(result.current!(frameAt(1 + i / 30))?.switched ?? false)
    }
    expect(switched.filter(Boolean)).toHaveLength(1)
  })

  it('disposes the resized frame when detection fails', () => {
    const { resized } = givenResizer()
    find.mockImplementationOnce(() => {
      throw new Error('opencv failed')
    })
    const { result } = renderHook(() => useGridDetector())
    expect(() => result.current!(frame)).toThrow('opencv failed')
    expect(resized.dispose).toHaveBeenCalledTimes(1)
  })

  it('warns once when the resizer fails', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    givenState('error')
    const { result, rerender } = renderHook(() => useGridDetector())
    rerender({})
    expect(result.current).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('[scanner] the frame resizer failed: no Metal device')
    warn.mockRestore()
  })

  it('resets the lattice warm-up when the grid is lost', () => {
    givenResizer()
    const crossings = Float32Array.from(
      [trapezoid[0], trapezoid[1], trapezoid[3], trapezoid[2]].flatMap((p) => [p.x, p.y]),
    )
    const estimate = jest
      .mocked(estimateLattice)
      .mockReset()
      .mockReturnValue({ rows: 1, cols: 1, crossings, confidence: 0.9 })
    find.mockReturnValue([{ quad: trapezoid, score: 0.4 }])
    const { result } = renderHook(() => useGridDetector({} as Cv))
    // Run past WARM_FRAMES so the detector enters the strided state.
    for (let i = 0; i < 2 * SWITCH_FRAMES + 1; i++) result.current!(frameAt(1 + i / 30))
    const beforeLoss = estimate.mock.calls.length
    // Lose the grid past LOSS_HOLD (0.25 s).
    find.mockReturnValue([])
    result.current!(frameAt(2))
    result.current!(frameAt(2.5))
    expect(estimate.mock.calls.length).toBe(beforeLoss)
    // Re-acquire: warm-up must run on every frame so SWITCH_FRAMES consecutive frames lock the lattice without waiting for LATTICE_STRIDE.
    find.mockReturnValue([{ quad: trapezoid, score: 0.4 }])
    let reacquired = null
    for (let i = 0; i < SWITCH_FRAMES; i++) reacquired = result.current!(frameAt(3 + i / 30))
    expect(estimate.mock.calls.length).toBe(beforeLoss + SWITCH_FRAMES)
    expect(reacquired?.lattice).not.toBeNull()
    find.mockReset()
  })
})
