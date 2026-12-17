import { renderHook } from '@testing-library/react-native'
import * as Haptics from 'expo-haptics'
import type { MoveHapticInput } from '@/gameKit/utils/move.utils'
import { hapticOf, useMoveHaptics } from './useMoveHaptics'

const input = (
  kind: MoveHapticInput['kind'],
  overrides: Partial<Omit<MoveHapticInput, 'kind'>> = {},
): MoveHapticInput => ({
  kind,
  mistake: false,
  completedGrid: false,
  completedUnitOrDigit: false,
  ...overrides,
})

describe('hapticOf', () => {
  it('gives null when there is no move', () => {
    expect(hapticOf(null, false)).toBeNull()
  })

  it('gives warning on mistake and error when lost', () => {
    expect(hapticOf(input('number', { mistake: true }), false)).toBe('warning')
    expect(hapticOf(input('number', { mistake: true }), true)).toBe('error')
  })

  it('gives success on grid completion and thud on unit or digit completion', () => {
    expect(hapticOf(input('number', { completedGrid: true }), false)).toBe('success')
    expect(hapticOf(input('number', { completedUnitOrDigit: true }), false)).toBe('thud')
  })

  it.each([
    ['number', 'tap'],
    ['hint', 'soft'],
    ['note', 'tick'],
    ['erase', 'tick'],
    ['undo', 'tick'],
    ['clear', 'tick'],
  ] as const)('gives %s the %s haptic', (kind, expected) => {
    expect(hapticOf(input(kind), false)).toBe(expected)
  })
})

describe('useMoveHaptics', () => {
  it('plays once per move reference and skips same-reference rerenders', () => {
    const first = input('number')
    const { rerender } = renderHook(({ move }: { move: MoveHapticInput | null }) => useMoveHaptics(move, false), {
      initialProps: { move: first as MoveHapticInput | null },
    })
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1)
    rerender({ move: first })
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1)
  })
})
