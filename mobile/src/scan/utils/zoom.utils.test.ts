import { activePresetIndex, clampZoom, fallbackMultiplier, rampEasing, zoomPresets } from './zoom.utils'

const displays = (...args: Parameters<typeof zoomPresets>) => zoomPresets(...args).map((preset) => preset.display)

describe('fallbackMultiplier', () => {
  it('reads the wide lens switch of a phone with an ultra-wide lens', () => {
    expect(fallbackMultiplier(true, [2, 6])).toBe(0.5)
  })

  it('is 1 without an ultra-wide lens, also with a telephoto switch', () => {
    expect(fallbackMultiplier(false, [2])).toBe(1)
    expect(fallbackMultiplier(true, [])).toBe(1)
  })
})

describe('clampZoom', () => {
  it('keeps the zoom in the range', () => {
    const range = { min: 1, max: 8 }
    expect([clampZoom(0.2, range), clampZoom(3, range), clampZoom(20, range)]).toEqual([1, 3, 8])
  })
})

const zoomAt = (from: number, to: number, progress: number) => from + (to - from) * rampEasing(to / from)(progress)

describe('rampEasing', () => {
  it('grows the zoom by the same factor in each time step, in both directions', () => {
    expect([0, 0.5, 1].map((progress) => zoomAt(1, 4, progress))).toEqual([1, 2, 4])
    expect(zoomAt(4, 1, 0.5)).toBeCloseTo(2)
  })

  it('is linear when the start and the end are equal', () => {
    expect(rampEasing(1)(0.5)).toBe(0.5)
  })
})

describe('zoomPresets', () => {
  it('sorts the stops of the phone and keeps one of each', () => {
    expect(displays({ min: 1, max: 120 }, 0.5, [10, 2, 4, 2, 16])).toEqual([0.5, 1, 2, 5, 8])
  })

  it('gives the raw factor of each display factor', () => {
    expect(zoomPresets({ min: 1, max: 120 }, 0.5, [])).toEqual([
      { raw: 1, display: 0.5 },
      { raw: 2, display: 1 },
      { raw: 4, display: 2 },
    ])
  })

  it('adds 1x and 2x to a single lens that reports no stop', () => {
    expect(displays({ min: 1, max: 8 }, 1, [])).toEqual([1, 2])
  })

  it('keeps a stop near 2x instead of the added 2x', () => {
    expect(displays({ min: 0.6, max: 8 }, 1, [2.1])).toEqual([0.6, 1, 2.1])
  })

  it('adds 2x beside a telephoto lens that is far from 2x', () => {
    expect(displays({ min: 1, max: 30 }, 1, [3])).toEqual([1, 2, 3])
  })

  it('drops the stops outside the range', () => {
    expect(displays({ min: 1, max: 1.9 }, 1, [0.5, 3])).toEqual([])
    expect(displays({ min: 1, max: 4 }, 1, [0.5, 10])).toEqual([1, 2])
  })

  it('gives no preset when fewer than two remain', () => {
    expect(zoomPresets({ min: 1, max: 1 }, 1, [])).toEqual([])
    expect(zoomPresets({ min: 1, max: 1.5 }, 1, [])).toEqual([])
  })
})

describe('activePresetIndex', () => {
  const presets = zoomPresets({ min: 1, max: 120 }, 0.5, [])

  it('highlights the last preset that the zoom has reached', () => {
    expect([1, 1.9, 2, 3.999, 30].map((raw) => activePresetIndex(presets, raw))).toEqual([0, 0, 1, 2, 2])
  })
})
