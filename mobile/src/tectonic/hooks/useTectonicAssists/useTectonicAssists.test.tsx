import { act, renderHook } from '@testing-library/react-native'
import Storage from 'expo-sqlite/kv-store'
import {
  DEFAULT_TECTONIC_ASSISTS,
  TECTONIC_ASSISTS_KEY,
  type TectonicAssistName,
} from '@/tectonic/constants/assists.constants'
import { useTectonicAssists } from './useTectonicAssists'

// The store is one module value for the whole test file, so each test turns every assist on again.
afterEach(async () => {
  const { result, unmount } = renderHook(() => useTectonicAssists())
  const names = Object.keys(DEFAULT_TECTONIC_ASSISTS) as TectonicAssistName[]
  await act(async () => {
    names.forEach((name) => result.current.setAssist(name, true))
  })
  unmount()
})

it('gives every assist on when nothing is saved', () => {
  const { result } = renderHook(() => useTectonicAssists())
  expect(result.current.assists).toEqual(DEFAULT_TECTONIC_ASSISTS)
})

it('tells every reader at once', async () => {
  const settings = renderHook(() => useTectonicAssists())
  const game = renderHook(() => useTectonicAssists())
  await act(async () => settings.result.current.setAssist('region', false))
  expect(game.result.current.assists.region).toBe(false)
})

it('saves under its own key, not `game.assists` (TF-22)', async () => {
  const { result } = renderHook(() => useTectonicAssists())
  await act(async () => result.current.setAssist('neighbours', false))
  expect(Storage.setItemAsync).toHaveBeenLastCalledWith(
    TECTONIC_ASSISTS_KEY,
    JSON.stringify({ ...DEFAULT_TECTONIC_ASSISTS, neighbours: false }),
  )
  expect(TECTONIC_ASSISTS_KEY).not.toBe('game.assists')
})
