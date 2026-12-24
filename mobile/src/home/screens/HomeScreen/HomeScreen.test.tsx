import { router, Stack } from 'expo-router'
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { createGame, createTectonicGame, generate } from '@sudoku/core'
import { sampleTectonic } from '@modules/tectonic-generator/wasm.testkit'
import { ConfirmReplaceProvider } from '@/components/ConfirmReplace'
import { FeatureFlagsContext } from '@/hooks/useFeatureFlags'
import { createMemoryStorage, type GameStorage } from '@/storage'
import { GameStorageContext } from '@/storage/hooks/useGameStorage'
import { OwnerContext } from '@/storage/hooks/useOwner'
import { HomeScreen } from './HomeScreen'

function renderHome(storage: GameStorage = createMemoryStorage(), owner: string | null = null) {
  renderRouter(
    {
      _layout: () => (
        <GameStorageContext value={storage}>
          <FeatureFlagsContext value={new Set(['tectonic'] as const)}>
            <OwnerContext value={owner}>
              <ConfirmReplaceProvider>
                <Stack screenOptions={{ headerShown: false }} />
              </ConfirmReplaceProvider>
            </OwnerContext>
          </FeatureFlagsContext>
        </GameStorageContext>
      ),
      index: HomeScreen,
      game: () => <Text>game</Text>,
      tectonic: () => <Text>tectonic</Text>,
    },
    { initialUrl: '/' },
  )
  return storage
}

// Presses a button of the "Start a new game?" sheet, once it shows.
const answer = async (testID: 'replace-confirm' | 'replace-cancel') => {
  const button = await screen.findByTestId(testID)
  await act(async () => fireEvent.press(button))
}

// act keeps the router update of the start inside the test.
const pressLevel = async (name: string) => {
  const button = await screen.findByRole('button', { name })
  // A block, so act does not wait for the start: it resolves only after the answer of the player.
  await act(async () => {
    fireEvent.press(button)
  })
}

async function startEasy(storage: GameStorage) {
  await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: createGame(generate('easy', 9)),
    owner: null,
  })
}

// The reanimated mock of expo-router/testing-library has no useReducedMotion. With it on, a sheet closes at once.
beforeAll(() => {
  jest.requireMock<{ useReducedMotion(): boolean }>('react-native-reanimated').useReducedMotion = () => true
})

afterEach(() => jest.restoreAllMocks())

it('starts a generated game at the tapped level, then opens the game', async () => {
  const storage = renderHome()
  await pressLevel('Hard')
  await waitFor(() => expect(screen).toHavePathname('/game'))
  const progress = await storage.puzzles.current('sudoku')
  expect(progress).toMatchObject({ level: 'hard', source: 'generated' })
  expect(progress?.seed).toEqual(expect.any(Number))
  expect(progress?.game.givens).toEqual(generate('hard', progress?.seed ?? 0).givens)
})

it('starts the game for the signed-in owner', async () => {
  const storage = createMemoryStorage()
  const start = jest.spyOn(storage.puzzles, 'start')
  renderHome(storage, 'user-alice')
  await pressLevel('Easy')
  await waitFor(() => expect(screen).toHavePathname('/game'))
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ owner: 'user-alice' }))
})

it('asks before it replaces a game in progress, and Cancel keeps that game and stays home', async () => {
  const storage = createMemoryStorage()
  await startEasy(storage)
  renderHome(storage)
  await pressLevel('Hard')
  await answer('replace-cancel')
  expect(screen).toHavePathname('/')
  expect(await storage.puzzles.current('sudoku')).toMatchObject({ level: 'easy' })
})

it('replaces the game in progress on New game', async () => {
  const storage = createMemoryStorage()
  await startEasy(storage)
  renderHome(storage)
  await pressLevel('Hard')
  await answer('replace-confirm')
  await waitFor(() => expect(screen).toHavePathname('/game'))
  expect(await storage.puzzles.current('sudoku')).toMatchObject({ level: 'hard' })
})

it('a double tap on a level starts one game', async () => {
  const storage = createMemoryStorage()
  const start = jest.spyOn(storage.puzzles, 'start')
  renderHome(storage)
  const hard = await screen.findByRole('button', { name: 'Hard' })
  fireEvent.press(hard)
  fireEvent.press(hard)
  await waitFor(() => expect(screen).toHavePathname('/game'))
  expect(start).toHaveBeenCalledTimes(1)
})

/** What the native stack sends when the next screen covers Home. */
const coverHome = () =>
  act(async () => {
    const home = screen.UNSAFE_root.findAll((node) => typeof node.props.onDisappear === 'function')[0]!
    home.props.onDisappear()
  })

describe('the game slider', () => {
  afterEach(async () => {
    // The choice lives in one store for the whole file, so each test goes back to Sudoku.
    const sudoku = screen.queryByTestId('home-game-sudoku')
    if (sudoku) await act(async () => fireEvent.press(sudoku))
  })

  it('selects Sudoku on the first launch', async () => {
    renderHome()
    expect(await screen.findByRole('tab', { name: 'Sudoku', selected: true })).toBeTruthy()
    expect(screen.getByTestId('new-game-easy')).toBeTruthy()
  })

  it('switches to Tectonic and keeps the live Sudoku game', async () => {
    const storage = createMemoryStorage()
    await startEasy(storage)
    renderHome(storage)
    expect(await screen.findByTestId('continue')).toBeTruthy()
    await act(async () => fireEvent.press(screen.getByTestId('home-game-tectonic')))
    expect(screen.getByRole('tab', { name: 'Tectonic', selected: true })).toBeTruthy()
    expect(screen.queryByTestId('new-game-easy')).toBeNull()
    expect(screen.queryByTestId('continue')).toBeNull()
    expect(await storage.puzzles.current('sudoku')).toMatchObject({ level: 'easy' })
    await act(async () => fireEvent.press(screen.getByTestId('home-game-sudoku')))
    expect(screen.getByTestId('continue')).toBeTruthy()
  })
  it('opens the level picker on a size tap, starts the chosen level and opens the game', async () => {
    const storage = renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-small')))
    fireEvent.press(await screen.findByTestId('tectonic-level-medium'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    const progress = await storage.puzzles.current('tectonic')
    expect(progress).toMatchObject({
      level: 'medium',
      source: 'generated',
      game: { maxRegionSize: 5, layout: { rows: 5, cols: 4 } },
    })
    expect(await storage.puzzles.current('sudoku')).toBeNull()
  })

  it('shows the empty shimmer loading grid before it generates the puzzle', async () => {
    const storage = renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-small')))
    fireEvent.press(await screen.findByTestId('tectonic-level-easy'))
    expect(await screen.findByTestId('tectonic-loading-grid')).toBeTruthy()
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    expect(await storage.puzzles.current('tectonic')).toMatchObject({ game: { layout: { rows: 5, cols: 4 } } })
  })

  const hidden = { includeHiddenElements: true }
  it.each(['preset', 'custom'])('keeps the loading grid of a %s start until the game covers Home', async (start) => {
    renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    if (start === 'preset') {
      await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-small')))
      fireEvent.press(await screen.findByTestId('tectonic-level-easy'))
    } else {
      await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-custom')))
      fireEvent.press(await screen.findByTestId('tectonic-custom-start'))
    }
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    expect(screen.getByTestId('tectonic-loading-grid', hidden)).toBeTruthy()
    await coverHome()
    expect(screen.queryByTestId('tectonic-loading-grid', hidden)).toBeNull()
    await act(async () => router.back())
    expect(screen.queryByTestId('tectonic-loading-grid', hidden)).toBeNull()
  })

  it('drops the loading grid also when no transition event arrives', async () => {
    renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-small')))
    fireEvent.press(await screen.findByTestId('tectonic-level-easy'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    await act(async () => jest.advanceTimersByTime(1500))
    expect(screen.queryByTestId('tectonic-loading-grid', hidden)).toBeNull()
  })

  it('offers every level for Small', async () => {
    renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-small')))
    expect(await screen.findByTestId('tectonic-level-easy')).toBeTruthy()
    expect(screen.getByTestId('tectonic-level-expert')).toBeTruthy()
    expect(screen.getByTestId('tectonic-level-hard')).toBeTruthy()
  })

  it('closes the picker on Cancel and starts nothing', async () => {
    const storage = renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-small')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-level-cancel')))
    expect(screen.queryByTestId('tectonic-level-easy')).toBeNull()
    expect(await storage.puzzles.current('tectonic')).toBeNull()
  })

  it('opens Custom, starts with chosen settings, and remembers the asked level', async () => {
    const storage = renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-custom')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-custom-size-label')))
    await act(async () => fireEvent.changeText(screen.getByTestId('tectonic-custom-rows'), '5'))
    await act(async () => fireEvent.changeText(screen.getByTestId('tectonic-custom-cols'), '4'))
    await act(async () => fireEvent.press(screen.getByTestId('tectonic-custom-region-6')))
    await act(async () => fireEvent.press(screen.getByTestId('tectonic-custom-level-hard')))
    fireEvent.press(screen.getByTestId('tectonic-custom-start'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    const progress = await storage.puzzles.current('tectonic')
    expect(progress?.game.layout).toMatchObject({ rows: 5, cols: 4 })
    expect(progress?.game.maxRegionSize).toBe(6)
    // Remembered settings keep asked level 'hard', not the real level returned by the generator.
    renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-custom')))
    expect(screen.getByTestId('tectonic-custom-size-label')).toHaveTextContent('5')
    expect(screen.getByTestId('tectonic-custom-cols-label')).toHaveTextContent('4')
    expect(screen.getByTestId('tectonic-custom-region-6')).toBeSelected()
    expect(screen.getByTestId('tectonic-custom-level-hard')).toBeSelected()
  })

  it('asks before a new size replaces the live Tectonic game', async () => {
    const storage = createMemoryStorage()
    await storage.puzzles.start({
      gameType: 'tectonic',
      level: 'easy',
      source: 'generated',
      game: { ...createTectonicGame(sampleTectonic(3, 5, 4, 'easy')), playedMs: 0, hintsUsed: 0 },
      owner: null,
    })
    renderHome(storage)
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-medium')))
    fireEvent.press(await screen.findByTestId('tectonic-level-easy'))
    expect(await screen.findByRole('header', { name: 'Start a new Tectonic game?' })).toBeTruthy()
    await answer('replace-cancel')
    expect(await storage.puzzles.current('tectonic')).toMatchObject({ game: { layout: { rows: 5, cols: 4 } } })
    expect(screen).not.toHavePathname('/tectonic')
  })

  it('continues the live Tectonic game', async () => {
    const storage = createMemoryStorage()
    await startEasy(storage)
    await storage.puzzles.start({
      gameType: 'tectonic',
      level: 'easy',
      source: 'generated',
      game: { ...createTectonicGame(sampleTectonic(3, 5, 4, 'easy')), playedMs: 0, hintsUsed: 0 },
      owner: null,
    })
    renderHome(storage)
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    expect(await screen.findByRole('button', { name: 'Continue, Easy, 5 by 4' })).toBeTruthy()
    expect(screen.getByText('Easy · 5 by 4')).toBeTruthy()
    // Both games are live now. The Sudoku side must not show the Tectonic size.
    await act(async () => fireEvent.press(screen.getByTestId('home-game-sudoku')))
    expect(screen.getByRole('button', { name: 'Continue, Easy' })).toBeTruthy()
    expect(screen.queryByText('Easy · 5 by 4')).toBeNull()
    await act(async () => fireEvent.press(screen.getByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('continue')))
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
  })
})
