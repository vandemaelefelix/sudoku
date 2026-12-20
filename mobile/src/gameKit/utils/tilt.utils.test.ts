import { GLARE_REST, MAX_ROTATE_X, MAX_ROTATE_Y, TILT_RANGE } from '@/gameKit/constants/tilt.constants'
import { cardRotation, glareStrength, isReading, tiltOf } from './tilt.utils'

const REST = { pitch: 0.6, roll: -0.2 }

it('gives no tilt at the rest position', () => {
  const tilt = tiltOf(REST, REST)
  expect(tilt.x).toBeCloseTo(0)
  expect(tilt.y).toBeCloseTo(0)
})

it('tilts in proportion to the turn of the phone', () => {
  const tilt = tiltOf({ pitch: REST.pitch + TILT_RANGE / 2, roll: REST.roll - TILT_RANGE / 4 }, REST)
  expect(tilt.x).toBeCloseTo(-0.25)
  expect(tilt.y).toBeCloseTo(0.5)
})

it('stops at a full tilt', () => {
  expect(tiltOf({ pitch: REST.pitch + 3, roll: REST.roll - 3 }, REST)).toEqual({ x: -1, y: 1 })
})

it('turns a full tilt into the largest rotation of the canvas', () => {
  const rotation = cardRotation({ x: 1, y: 1 })
  expect(rotation.rotateX).toBeCloseTo(-MAX_ROTATE_X)
  expect(rotation.rotateY).toBeCloseTo(MAX_ROTATE_Y)
})

it('takes only a real reading: the sensor gives zeros before its first value', () => {
  expect(isReading({ qw: 0, qx: 0, qy: 0, qz: 0 })).toBe(false)
  expect(isReading({ qw: 1, qx: 0, qy: 0, qz: 0 })).toBe(true)
  expect(isReading({ qw: 0.5, qx: 0.5, qy: 0.5, qz: 0.5 })).toBe(true)
})

it('gives the rest glare at rest and the full glare at a full tilt in any direction', () => {
  expect(glareStrength({ x: 0, y: 0 })).toBe(GLARE_REST)
  expect(glareStrength({ x: -1, y: 0 })).toBe(1)
  expect(glareStrength({ x: 0.8, y: 0.8 })).toBe(1)
  expect(glareStrength({ x: 0, y: 0.5 })).toBeCloseTo(GLARE_REST + (1 - GLARE_REST) / 2)
})
