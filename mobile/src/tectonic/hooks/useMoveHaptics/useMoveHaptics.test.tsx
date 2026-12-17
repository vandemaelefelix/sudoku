import { renderHook } from '@testing-library/react-native'
import * as Haptics from 'expo-haptics'
import type { TectonicSession } from '@sudoku/core'
import { hapticOf, useMoveHaptics } from './useMoveHaptics'

type Result = Pick<TectonicSession, 'mistakes' | 'status'>
const playing: Result = { mistakes: 0, status: 'playing' }

describe('hapticOf', () => {
  it('gives a warning for a mistake and an error for the one that ends the game', () => {
    expect(hapticOf(playing, { mistakes: 1, status: 'playing' })).toBe('warning')
    expect(hapticOf({ mistakes: 2, status: 'playing' }, { mistakes: 3, status: 'lost' })).toBe('error')
  })

  it('gives success for the solved grid', () => {
    expect(hapticOf(playing, { mistakes: 0, status: 'won' })).toBe('success')
  })

  it('gives nothing for a move that is not a mistake or a solve', () => {
    expect(hapticOf(playing, playing)).toBeNull()
    expect(hapticOf({ mistakes: 1, status: 'playing' }, { mistakes: 1, status: 'playing' })).toBeNull()
  })
})

function play(...steps: Result[]) {
  const { rerender } = renderHook((board: Result) => useMoveHaptics(board), { initialProps: playing })
  for (const board of steps) rerender(board)
}

it('plays one haptic for a mistake and one for the win, and none for a game that opens already lost', () => {
  play({ mistakes: 1, status: 'playing' }, { mistakes: 1, status: 'playing' }, { mistakes: 1, status: 'won' })
  expect(Haptics.notificationAsync).toHaveBeenCalledTimes(2)
  expect(Haptics.notificationAsync).toHaveBeenNthCalledWith(1, Haptics.NotificationFeedbackType.Warning)
  expect(Haptics.notificationAsync).toHaveBeenNthCalledWith(2, Haptics.NotificationFeedbackType.Success)
  jest.clearAllMocks()
  renderHook(() => useMoveHaptics({ mistakes: 3, status: 'lost' }))
  expect(Haptics.notificationAsync).not.toHaveBeenCalled()
})
