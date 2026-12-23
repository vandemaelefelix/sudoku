import type { Quad, ViewSize } from '@/utils/geometry.utils'

export const VIEW: ViewSize = { width: 402, height: 874 }

export const GRID: Quad = [
  { x: 50, y: 300 },
  { x: 350, y: 300 },
  { x: 350, y: 600 },
  { x: 50, y: 600 },
]

/** A canvas that records every draw call of the overlay. */
export function fakeCanvas() {
  return { drawPath: jest.fn(), drawAtlas: jest.fn() }
}
