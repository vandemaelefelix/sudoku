import type { HintTechniqueId } from '@sudoku/core'
import { createAppIntl } from '@/i18n/utils/intl.utils'
import { techniqueName } from '@/utils/hintText.utils'
import { fireEvent, render, screen } from '@testing-library/react-native'
import Storage from 'expo-sqlite/kv-store'
import type { ReactNode } from 'react'
import { Text } from 'react-native'
import { FeatureFlagsContext } from '@/hooks/useFeatureFlags'
import { HOME_GAME_KEY } from '@/preferences/constants/homeGame.constants'
import { techniqueIds } from '@/techniques/utils/techniques.utils'
import { TechniquesScreen } from './TechniquesScreen'

it('lists every technique in hint order, with its name and its definition', () => {
  render(<TechniquesScreen onBack={jest.fn()} onOpen={jest.fn()} tectonicList={null} />)
  const rows = screen.getAllByRole('button').filter((row) => row.props.accessibilityLabel !== 'Back')
  expect(rows.map((row) => row.props.accessibilityLabel)).toEqual(
    techniqueIds().map((id) => techniqueName(createAppIntl('en'), id as HintTechniqueId)),
  )
  expect(screen.getByText('A row, column or box with one empty cell. That cell gets the missing digit.')).toBeTruthy()
})

it('opens the page of a technique on a tap', () => {
  const onOpen = jest.fn()
  render(<TechniquesScreen onBack={jest.fn()} onOpen={onOpen} tectonicList={null} />)
  fireEvent.press(screen.getByRole('button', { name: 'X-wing' }))
  expect(onOpen).toHaveBeenCalledWith('xWing')
})

it('goes back', () => {
  const onBack = jest.fn()
  render(<TechniquesScreen onBack={onBack} onOpen={jest.fn()} tectonicList={null} />)
  fireEvent.press(screen.getByRole('button', { name: 'Back' }))
  expect(onBack).toHaveBeenCalled()
})

function TectonicOn({ children }: { children: ReactNode }) {
  return <FeatureFlagsContext value={new Set(['tectonic'] as const)}>{children}</FeatureFlagsContext>
}

it('switches to the Tectonic list and back', () => {
  render(<TechniquesScreen onBack={jest.fn()} onOpen={jest.fn()} tectonicList={<Text>Tectonic list</Text>} />, {
    wrapper: TectonicOn,
  })
  expect(screen.queryByText('Tectonic list')).toBeNull()
  fireEvent.press(screen.getByTestId('techniques-game-tectonic'))
  expect(screen.getByText('Tectonic list')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'X-wing' })).toBeNull()
  fireEvent.press(screen.getByTestId('techniques-game-sudoku'))
  expect(screen.getByRole('button', { name: 'X-wing' })).toBeTruthy()
  expect(Storage.setItemAsync).not.toHaveBeenCalledWith(HOME_GAME_KEY, expect.anything())
})

it('has no switch while the Tectonic flag is off', () => {
  render(<TechniquesScreen onBack={jest.fn()} onOpen={jest.fn()} tectonicList={null} />)
  expect(screen.queryByTestId('techniques-game-tectonic')).toBeNull()
})
