import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { IntlProvider } from 'react-intl'
import { FeatureFlagsContext } from '@/hooks/useFeatureFlags'
import { CATALOGUES } from '@/i18n/messages'
import { playHaptic } from '@/utils/haptics.utils'
import { SplashContext } from '@/splash/hooks/useSplash'
import { HomeMenu } from './HomeMenu'

import type { GameType } from '@sudoku/core'
import type { HomeStats } from '@/home/utils/homeStats.utils'

jest.mock('@/utils/haptics.utils', () => ({ playHaptic: jest.fn() }))

const tectonicOn = ({ children }: { children: ReactNode }) => (
  <FeatureFlagsContext value={new Set(['tectonic'] as const)}>{children}</FeatureFlagsContext>
)

function renderMenu(
  continueLevel: 'medium' | null = null,
  stats: HomeStats | null | undefined = null,
  game: GameType = 'sudoku',
) {
  const props = {
    continueLevel,
    stats,
    game,
    onGameChange: jest.fn(),
    onNewGame: jest.fn(),
    onTectonicSize: jest.fn(),
    onTectonicCustom: jest.fn(),
    onContinue: jest.fn(),
    onScan: jest.fn(),
    onSettings: jest.fn(),
    onStats: jest.fn(),
  }
  render(<HomeMenu {...props} />, { wrapper: tectonicOn })
  return props
}

it('lists the four levels, and a tap asks for a game at that level', () => {
  const { onNewGame } = renderMenu()
  for (const name of ['Easy', 'Medium', 'Hard', 'Expert']) {
    expect(screen.getByRole('button', { name })).toBeTruthy()
  }
  fireEvent.press(screen.getByRole('button', { name: 'Expert' }))
  expect(onNewGame).toHaveBeenCalledWith('expert')
})

it.each(['sudoku', 'tectonic'] as const)(
  'shows New game as a section heading on the %s side, without a rule',
  (game) => {
    renderMenu(null, null, game)
    expect(screen.getByRole('header', { name: 'New game' })).toBeTruthy()
    expect(screen.queryByTestId('decoration-opart-section-rule')).toBeNull()
  },
)

it('shows Continue only when a game is in progress', () => {
  renderMenu(null)
  expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull()
})

it('shows Continue and the levels together when a game is in progress', () => {
  const { onContinue } = renderMenu('medium')
  fireEvent.press(screen.getByRole('button', { name: 'Continue, Medium' }))
  expect(onContinue).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('button', { name: 'Easy' })).toBeTruthy()
})

it('adds the grid size to Continue when it has one', () => {
  render(
    <IntlProvider locale="nl-BE" messages={CATALOGUES.nl}>
      <HomeMenu
        game="tectonic"
        continueLevel="medium"
        continueSize={{ rows: 9, cols: 7 }}
        stats={null}
        onGameChange={jest.fn()}
        onNewGame={jest.fn()}
        onTectonicSize={jest.fn()}
        onTectonicCustom={jest.fn()}
        onContinue={jest.fn()}
        onScan={jest.fn()}
        onSettings={jest.fn()}
        onStats={jest.fn()}
      />
    </IntlProvider>,
  )
  expect(screen.getByRole('button', { name: 'Verdergaan, Gemiddeld, 9 bij 7' })).toBeTruthy()
  expect(screen.getByText('Gemiddeld · 9 bij 7')).toBeTruthy()
})

it('links to Scan and to Settings', () => {
  const { onScan, onSettings } = renderMenu()
  fireEvent.press(screen.getByRole('button', { name: 'Scan a puzzle' }))
  fireEvent.press(screen.getByRole('button', { name: 'Settings' }))
  expect(onScan).toHaveBeenCalledTimes(1)
  expect(onSettings).toHaveBeenCalledTimes(1)
})

it('shows the stats card, and a tap opens the stats', () => {
  const { onStats } = renderMenu(null, { winRate: 0.76, played: 25, streak: 3 })
  fireEvent.press(screen.getByRole('button', { name: '76% won, 3 day streak. Open stats' }))
  expect(onStats).toHaveBeenCalledTimes(1)
})

it('shows a line of text instead of the card when no game finished', () => {
  renderMenu(null, { winRate: null, played: 0, streak: 0 })
  expect(screen.getByText('No finished games yet. Your stats show up here.')).toBeTruthy()
  expect(screen.queryByLabelText(/day streak/)).toBeNull()
})

it('shows neither the card nor the line when the stats did not load', () => {
  renderMenu(null, null)
  expect(screen.queryByLabelText(/day streak/)).toBeNull()
  expect(screen.queryByText(/No finished games/)).toBeNull()
})

it('tells the splash that it is ready when the store has answered, and not before', () => {
  const markReady = jest.fn()
  const props = {
    stats: null,
    game: 'sudoku' as const,
    onGameChange: jest.fn(),
    onNewGame: jest.fn(),
    onTectonicSize: jest.fn(),
    onTectonicCustom: jest.fn(),
    onContinue: jest.fn(),
    onScan: jest.fn(),
    onSettings: jest.fn(),
    onStats: jest.fn(),
  }
  const { rerender } = render(
    <SplashContext value={{ phase: 'intro', markReady }}>
      <HomeMenu {...props} continueLevel={undefined} />
    </SplashContext>,
  )
  expect(markReady).not.toHaveBeenCalled()
  rerender(
    <SplashContext value={{ phase: 'intro', markReady }}>
      <HomeMenu {...props} continueLevel={null} />
    </SplashContext>,
  )
  expect(markReady).toHaveBeenCalledTimes(1)
})

it('gives every button the stable test ID of the end-to-end flows', () => {
  const { onNewGame, onContinue, onScan, onSettings } = renderMenu('medium')
  for (const level of ['easy', 'medium', 'hard', 'expert']) {
    fireEvent.press(screen.getByTestId(`new-game-${level}`))
    expect(onNewGame).toHaveBeenLastCalledWith(level)
  }
  fireEvent.press(screen.getByTestId('continue'))
  fireEvent.press(screen.getByTestId('home-scan'))
  fireEvent.press(screen.getByTestId('home-settings'))
  expect(onContinue).toHaveBeenCalledTimes(1)
  expect(onScan).toHaveBeenCalledTimes(1)
  expect(onSettings).toHaveBeenCalledTimes(1)
})

it('shows the menu in Dutch', () => {
  render(
    <IntlProvider locale="nl-BE" messages={CATALOGUES.nl}>
      <HomeMenu
        continueLevel="medium"
        game="sudoku"
        onGameChange={jest.fn()}
        stats={{ played: 4, winRate: 0.75, streak: 2 }}
        onNewGame={jest.fn()}
        onTectonicSize={jest.fn()}
        onTectonicCustom={jest.fn()}
        onContinue={jest.fn()}
        onScan={jest.fn()}
        onSettings={jest.fn()}
        onStats={jest.fn()}
      />
    </IntlProvider>,
  )
  expect(screen.getByRole('button', { name: 'Verdergaan, Gemiddeld' })).toBeTruthy()
  for (const name of ['Gemakkelijk', 'Moeilijk', 'Expert', 'Scan een puzzel', 'Instellingen']) {
    expect(screen.getByRole('button', { name })).toBeTruthy()
  }
  expect(screen.getByText('Nieuw spel')).toBeTruthy()
  expect(screen.getByRole('button', { name: '75% gewonnen, 2 dagen op rij. Open de statistieken' })).toBeTruthy()
})

describe('the game slider', () => {
  it('shows the two games as tabs and marks the selected one', () => {
    renderMenu(null, null, 'tectonic')
    expect(screen.getByRole('tab', { name: 'Tectonic', selected: true })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Sudoku', selected: false })).toBeTruthy()
  })

  it('asks for the other game on a tap, with the test IDs of the flows', () => {
    const { onGameChange } = renderMenu()
    fireEvent.press(screen.getByTestId('home-game-tectonic'))
    expect(onGameChange).toHaveBeenCalledWith('tectonic')
  })

  it('ticks on a game switch, the same as the other switches', () => {
    renderMenu()
    fireEvent.press(screen.getByTestId('home-game-tectonic'))
    expect(playHaptic).toHaveBeenCalledWith('tick')
  })

  it('shows the Sudoku levels, the stats card and the scan link on the Sudoku side', () => {
    renderMenu(null, { winRate: 0.5, played: 2, streak: 1 })
    expect(screen.getByTestId('new-game-easy')).toBeTruthy()
    expect(screen.getByTestId('home-scan')).toBeTruthy()
    expect(screen.queryByTestId('tectonic-level-easy')).toBeNull()
  })

  it('shows no Sudoku levels but the scan link on the Tectonic side, and the Tectonic stats card', () => {
    renderMenu(null, { winRate: 0.5, played: 2, streak: 1 }, 'tectonic')
    expect(screen.queryByTestId('new-game-easy')).toBeNull()
    expect(screen.getByTestId('home-scan')).toBeTruthy()
    expect(screen.getByTestId('tectonic-stats-card')).toBeTruthy()
    expect(screen.getByLabelText('50% won, 1 day streak. Open stats')).toBeTruthy()
    expect(screen.getByTestId('tectonic-size-small')).toBeTruthy()
    expect(screen.getByTestId('tectonic-size-custom')).toBeTruthy()
    expect(screen.getByTestId('home-settings')).toBeTruthy()
  })

  it('lists Small, Medium, Large and Custom on the Tectonic side', () => {
    const { onTectonicSize, onTectonicCustom } = renderMenu(null, null, 'tectonic')
    expect(screen.queryByTestId('tectonic-level-easy')).toBeNull()
    fireEvent.press(screen.getByTestId('tectonic-size-small'))
    expect(onTectonicSize).toHaveBeenLastCalledWith({
      rows: 5,
      cols: 4,
      levels: ['easy', 'medium', 'hard', 'expert'],
    })
    fireEvent.press(screen.getByTestId('tectonic-size-medium'))
    expect(onTectonicSize).toHaveBeenLastCalledWith({ rows: 8, cols: 7, levels: ['easy', 'medium', 'hard', 'expert'] })
    fireEvent.press(screen.getByTestId('tectonic-size-large'))
    expect(onTectonicSize).toHaveBeenLastCalledWith({ rows: 11, cols: 9, levels: ['easy', 'medium', 'hard', 'expert'] })
    fireEvent.press(screen.getByTestId('tectonic-size-custom'))
    expect(onTectonicCustom).toHaveBeenCalledTimes(1)
  })

  it('shows the Tectonic sizes with Continue while a Tectonic game is in progress', () => {
    renderMenu('medium', null, 'tectonic')
    expect(screen.getByTestId('continue')).toBeTruthy()
    expect(screen.getByTestId('tectonic-size-small')).toBeTruthy()
  })

  it('shows the Continue of the selected side', () => {
    const { onContinue } = renderMenu('medium', null, 'tectonic')
    fireEvent.press(screen.getByTestId('continue'))
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
})

it('hides the game slider while the Tectonic flag is off', () => {
  render(
    <HomeMenu
      continueLevel={null}
      stats={null}
      game="sudoku"
      onGameChange={jest.fn()}
      onNewGame={jest.fn()}
      onTectonicSize={jest.fn()}
      onTectonicCustom={jest.fn()}
      onContinue={jest.fn()}
      onScan={jest.fn()}
      onSettings={jest.fn()}
      onStats={jest.fn()}
    />,
  )
  expect(screen.queryByTestId('home-game')).toBeNull()
  expect(screen.getByTestId('new-game-easy')).toBeTruthy()
})

const alignOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style).justifyContent

it('puts the text of a game button at the start, and a size at the end', () => {
  renderMenu('medium')
  expect(alignOf('continue')).toBe('flex-start')
  expect(alignOf('new-game-easy')).toBe('flex-start')
})

it('puts the dimensions of a Tectonic size at the end of its button', () => {
  renderMenu(null, null, 'tectonic')
  expect(alignOf('tectonic-size-small')).toBe('space-between')
  expect(alignOf('tectonic-size-custom')).toBe('flex-start')
})
