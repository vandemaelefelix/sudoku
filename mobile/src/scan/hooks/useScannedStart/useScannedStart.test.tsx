import { Stack } from 'expo-router'
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { Pressable, Text } from 'react-native'
import { createGame, generate, isWrong } from '@sudoku/core'
import { ConfirmReplaceProvider } from '@/components/ConfirmReplace'
import type { ScannedStart } from '@/scan/utils/play.utils'
import { scannedLevel } from '@/sudoku/utils/newGame.utils'
import { createMemoryStorage, type GameStorage } from '@/storage'
import { GameStorageContext } from '@/storage/hooks/useGameStorage'
import { OwnerContext } from '@/storage/hooks/useOwner'
import { useScannedStart } from './useScannedStart'

const { givens, solution } = generate('hard', 4)
const open = givens.findIndex((digit) => digit === 0)
const entries = givens.map((_, cell) => (cell === open ? ((solution[open] ?? 0) % 9) + 1 : 0))
const START: ScannedStart = { givens, solution, entries }

function PlayProbe() {
  const play = useScannedStart()
  return (
    <Pressable accessibilityRole="button" onPress={() => play(START)}>
      <Text>Play this puzzle</Text>
    </Pressable>
  )
}

function renderScan(storage: GameStorage = createMemoryStorage(), owner: string | null = null) {
  renderRouter(
    {
      _layout: () => (
        <GameStorageContext value={storage}>
          <OwnerContext value={owner}>
            <ConfirmReplaceProvider>
              <Stack screenOptions={{ headerShown: false }} />
            </ConfirmReplaceProvider>
          </OwnerContext>
        </GameStorageContext>
      ),
      index: () => <Text>home</Text>,
      scan: PlayProbe,
      game: () => <Text>game</Text>,
    },
    { initialUrl: '/scan' },
  )
  return storage
}

const answer = async (testID: 'replace-confirm' | 'replace-cancel') => {
  const button = await screen.findByTestId(testID)
  await act(async () => fireEvent.press(button))
}

const pressPlay = async () => {
  const b = await screen.findByRole('button', { name: 'Play this puzzle' })
  fireEvent.press(b)
}

async function startGenerated(storage: GameStorage) {
  const other = generate('easy', 9)
  await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: createGame(other),
    owner: null,
  })
}

// The reanimated mock of expo-router/testing-library has no useReducedMotion. With it on, a sheet closes at once.
beforeAll(() => {
  jest.requireMock<{ useReducedMotion(): boolean }>('react-native-reanimated').useReducedMotion = () => true
})

afterEach(() => jest.restoreAllMocks())

it('starts the scan as the game in progress, then opens the game', async () => {
  const storage = renderScan()
  await pressPlay()
  await waitFor(() => expect(screen).toHavePathname('/game'))
  const progress = await storage.puzzles.current('sudoku')
  expect(progress).toMatchObject({ level: scannedLevel(givens), source: 'scanned' })
  expect(progress?.game.givens).toEqual(givens)
  expect(progress?.game.entries[open]).toBe(entries[open])
  expect(progress && isWrong(progress.game, open)).toBe(true)
  expect(progress?.game.mistakes).toBe(0)
})

it('asks before it replaces a game in progress, and Cancel keeps that game', async () => {
  const storage = createMemoryStorage()
  await startGenerated(storage)
  renderScan(storage)
  await pressPlay()
  await answer('replace-cancel')
  expect(screen).toHavePathname('/scan')
  expect(await storage.puzzles.current('sudoku')).toMatchObject({ source: 'generated' })
})
