import { solvedDelays } from './solvedPulse.utils'

describe('solvedDelays', () => {
  it('starts at the centre cell of a 9 x 9 grid and adds one step per Manhattan step', () => {
    const delays = solvedDelays(9, 9, 45)
    expect(delays).toHaveLength(81)
    expect(delays[40]).toBe(0)
    expect(delays[41]).toBe(45)
    expect(delays[49]).toBe(45)
    expect(delays[0]).toBe(8 * 45)
    expect(delays[80]).toBe(8 * 45)
  })

  it('starts at the centre cell of a rectangular Tectonic grid', () => {
    const delays = solvedDelays(2, 3, 40)
    expect(delays).toHaveLength(6)
    // Centre is row Math.floor(2 / 2) = 1, col Math.floor(3 / 2) = 1, cell 4.
    expect(delays[4]).toBe(0)
    expect(delays[3]).toBe(40)
    expect(delays[5]).toBe(40)
    expect(delays[1]).toBe(40)
    expect(delays[0]).toBe(80)
    expect(delays[2]).toBe(80)
  })
})
