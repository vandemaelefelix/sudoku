import { Stack } from 'expo-router'
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { Alert, Text, type AlertButton } from 'react-native'
import { createGame, createTectonicGame, generate, generateTectonic } from '@sudoku/core'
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
              <Stack screenOptions={{ headerShown: false }} />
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

function answerAlert(text: string) {
  return jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((button) => button.text === text)?.onPress?.()
  })
}

// The alert answers at once, so the start goes on in the same turn. act keeps its router update inside the test.
const pressLevel = async (name: string) => {
  const button = await screen.findByRole('button', { name })
  await act(async () => fireEvent.press(button))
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
  const alert = answerAlert('Cancel')
  renderHome(storage)
  await pressLevel('Hard')
  await waitFor(() => expect(alert).toHaveBeenCalledTimes(1))
  expect(screen).toHavePathname('/')
  expect(await storage.puzzles.current('sudoku')).toMatchObject({ level: 'easy' })
})

it('replaces the game in progress on New game', async () => {
  const storage = createMemoryStorage()
  await startEasy(storage)
  answerAlert('New game')
  renderHome(storage)
  await pressLevel('Hard')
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
  it('opens the size picker on a level tap, starts the chosen size and opens the game', async () => {
    const storage = renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-level-medium')))
    fireEvent.press(await screen.findByTestId('tectonic-size-small'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    const progress = await storage.puzzles.current('tectonic')
    expect(progress).toMatchObject({ level: 'medium', source: 'generated', game: { layout: { rows: 5, cols: 4 } } })
    expect(await storage.puzzles.current('sudoku')).toBeNull()
  })

  it('shows the busy state before it generates the puzzle', async () => {
    const storage = renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-level-easy')))
    fireEvent.press(await screen.findByTestId('tectonic-size-small'))
    expect(screen.getByText('Making your puzzle')).toBeTruthy()
    expect(await storage.puzzles.current('tectonic')).toBeNull()
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
  })

  it('offers only the sizes that allow Expert', async () => {
    renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-level-expert')))
    expect(await screen.findByTestId('tectonic-size-large')).toBeTruthy()
    expect(screen.queryByTestId('tectonic-size-small')).toBeNull()
  })

  it('closes the picker on Cancel and starts nothing', async () => {
    const storage = renderHome()
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-level-easy')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-size-cancel')))
    expect(screen.queryByTestId('tectonic-size-small')).toBeNull()
    expect(await storage.puzzles.current('tectonic')).toBeNull()
  })

  it('asks before a new size replaces the live Tectonic game', async () => {
    const storage = createMemoryStorage()
    await storage.puzzles.start({
      gameType: 'tectonic',
      level: 'easy',
      source: 'generated',
      game: { ...createTectonicGame(generateTectonic(3, 5, 4, 'easy')), playedMs: 0, hintsUsed: 0 },
      owner: null,
    })
    const alert = answerAlert('Cancel')
    renderHome(storage)
    await act(async () => fireEvent.press(await screen.findByTestId('home-game-tectonic')))
    await act(async () => fireEvent.press(await screen.findByTestId('tectonic-level-easy')))
    fireEvent.press(await screen.findByTestId('tectonic-size-medium'))
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith('Start a new Tectonic game?', expect.any(String), expect.any(Array)),
    )
    expect(await storage.puzzles.current('tectonic')).toMatchObject({ game: { layout: { rows: 5, cols: 4 } } })
    expect(screen).not.toHavePathname('/tectonic')
    alert.mockRestore()
  })

  it('continues the live Tectonic game', async () => {
    const storage = createMemoryStorage()
    await startEasy(storage)
    await storage.puzzles.start({
      gameType: 'tectonic',
      level: 'easy',
      source: 'generated',
      game: { ...createTectonicGame(generateTectonic(3, 5, 4, 'easy')), playedMs: 0, hintsUsed: 0 },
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
