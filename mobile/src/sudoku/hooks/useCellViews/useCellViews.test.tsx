import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { DEFAULT_ASSISTS, type AssistName } from '@/sudoku/constants/assists.constants'
import { GameProvider } from '@/sudoku/components/GameProvider'
import { useAssists } from '@/sudoku/hooks/useAssists'
import { useGameActions } from '@/sudoku/hooks/useGameActions'
import { sampleStart } from '@/sudoku/utils/sample.utils'
import { useCellViews } from './useCellViews'

const wrapper = ({ children }: { children: ReactNode }) => <GameProvider start={sampleStart()}>{children}</GameProvider>

const useGameAndAssists = () => ({ views: useCellViews(), actions: useGameActions(), ...useAssists() })

afterEach(async () => {
  const { result, unmount } = renderHook(() => useAssists())
  const names = Object.keys(DEFAULT_ASSISTS) as AssistName[]
  await act(async () => {
    names.forEach((name) => result.current.setAssist(name, true))
  })
  unmount()
})

it('follows a switch at once, without a new game', async () => {
  const { result } = renderHook(useGameAndAssists, { wrapper })
  act(() => result.current.actions.select(40))
  expect(result.current.views[36]?.shade).toBe('peer')

  await act(async () => result.current.setAssist('rowColumn', false))
  expect(result.current.views[36]?.shade).toBe('none')

  await act(async () => result.current.setAssist('selectedCell', false))
  expect(result.current.views[40]).toMatchObject({ shade: 'peer', selected: false })
})
