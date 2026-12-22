import { edgeHit, edgeTarget } from './edgeTarget.utils'

describe('edgeTarget', () => {
  it('keeps 16 points on a normal board', () => {
    expect(edgeHit(40)).toBe(16)
    const box = edgeTarget(0, 0, true, 40, 2)
    expect(box).toEqual({ left: 2 + 8, top: 2 + 40 - 8, width: 24, height: 16 })
  })

  it('scales with the cell on a 20 x 20 board and leaves the middle of the cell free', () => {
    const cell = 17
    const hit = edgeHit(cell)
    expect(hit).toBeCloseTo(6.8)
    const right = edgeTarget(0, 0, false, cell, 0)
    expect(right.width).toBeGreaterThanOrEqual(6)
    expect(right.height).toBeGreaterThanOrEqual(6)
    // The right target reaches hit / 2 into the cell: the middle of the cell lies clear of it.
    expect(right.left).toBeGreaterThan(cell / 2)
    const below = edgeTarget(0, 0, true, cell, 0)
    expect(below.top).toBeGreaterThan(cell / 2)
  })
})
