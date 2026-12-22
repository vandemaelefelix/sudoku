import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { FeatureFlagsContext } from '@/hooks/useFeatureFlags'
import Storage from 'expo-sqlite/kv-store'
import { HOME_GAME_KEY } from '@/preferences/constants/homeGame.constants'
import { useHomeGame } from './useHomeGame'

const flagsOn = ({ children }: { children: ReactNode }) => (
  <FeatureFlagsContext value={new Set(['tectonic'] as const)}>{children}</FeatureFlagsContext>
)

// The store is one module value for the whole test file, so each test goes back to Sudoku.
afterEach(async () => {
  const { result, unmount } = renderHook(() => useHomeGame())
  await act(async () => result.current.setGame('sudoku'))
  unmount()
})

it('starts with Sudoku when nothing is saved', () => {
  const { result } = renderHook(() => useHomeGame())
  expect(result.current.game).toBe('sudoku')
})

it('keeps the choice for every screen and saves it', async () => {
  const home = renderHook(() => useHomeGame(), { wrapper: flagsOn })
  const other = renderHook(() => useHomeGame(), { wrapper: flagsOn })
  await act(async () => home.result.current.setGame('tectonic'))
  expect(other.result.current.game).toBe('tectonic')
  expect(await Storage.getItemAsync(HOME_GAME_KEY)).toBe('tectonic')
})

describe('without the tectonic flag', () => {
  it('shows Sudoku for a saved Tectonic choice and keeps the saved value', async () => {
    const on = renderHook(() => useHomeGame(), { wrapper: flagsOn })
    await act(async () => on.result.current.setGame('tectonic'))
    const off = renderHook(() => useHomeGame())
    expect(off.result.current.game).toBe('sudoku')
    expect(await Storage.getItemAsync(HOME_GAME_KEY)).toBe('tectonic')
  })
})
