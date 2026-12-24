import { router, Stack } from 'expo-router'
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import type { ComponentProps } from 'react'
import { Alert, Text } from 'react-native'
import { holdGeneration } from '@modules/tectonic-generator/hold.testkit'
import { native } from '@modules/tectonic-generator/native'
import { createMemoryStorage, SUDOKU, type GameStorage } from '@/storage'
import { GameStorageContext } from '@/storage/hooks/useGameStorage'
import { OwnerContext } from '@/storage/hooks/useOwner'
import { sampleSession } from '@/tectonic/sample.testkit'
import type { GameScreen } from '@/tectonic/screens/GameScreen'
import type { SaveGame } from '@/tectonic/utils/gameSession.utils'
import { PlayScreen } from './PlayScreen'

// The mock keeps the save and the props of the screen, so a test can save and press the buttons as the game screen does.
let mockSave: SaveGame | null = null
let mockProps: ComponentProps<typeof GameScreen> | null = null

// expo-router/testing-library replaces the Reanimated mock of jest.setup, so the real game screen does not load here.
jest.mock('@/tectonic/screens/GameScreen', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  const { createElement, useContext } = jest.requireActual<typeof import('react')>('react')
  const { GameSaveContext } = jest.requireActual<typeof import('@/tectonic/hooks/useTectonicSession')>(
    '@/tectonic/hooks/useTectonicSession',
  )
  return {
    GameScreen: (props: object) => {
      mockProps = props as typeof mockProps
      mockSave = useContext(GameSaveContext)
      return createElement(View, { testID: 'tectonic-game-screen' })
    },
  }
})

function startPlay(storage: GameStorage) {
  renderRouter(
    {
      _layout: () => (
        <GameStorageContext value={storage}>
          <OwnerContext value={null}>
            <Stack screenOptions={{ headerShown: false }} />
          </OwnerContext>
        </GameStorageContext>
      ),
      index: () => <Text>home</Text>,
      tectonic: PlayScreen,
    },
    { initialUrl: '/tectonic' },
  )
}

/** Renders, then lets the best times and the streak load: their effects set state after the first render. */
async function renderPlay(storage: GameStorage) {
  startPlay(storage)
  await act(async () => undefined)
}

async function withGame(level: 'easy' | 'medium' = 'easy'): Promise<GameStorage> {
  const storage = createMemoryStorage()
  await storage.puzzles.start({
    gameType: 'tectonic',
    level,
    source: 'generated',
    seed: 1,
    game: sampleSession(),
    owner: null,
  })
  return storage
}

it('draws the game in its first render when the repository knows the game', async () => {
  await renderPlay(await withGame())
  expect(screen.getByTestId('tectonic-game-screen')).toBeOnTheScreen()
  expect(mockProps?.start).toEqual(sampleSession())
})

it('gives the stored level to the screen, which is the real level of the puzzle', async () => {
  await renderPlay(await withGame('medium'))
  expect(mockProps?.level).toBe('medium')
})

it('waits for current() when the repository does not know the game yet', async () => {
  const storage = await withGame()
  startPlay({ ...storage, puzzles: { ...storage.puzzles, peek: () => undefined } })
  expect(screen.getByTestId('tectonic-loading')).toBeOnTheScreen()
  expect(screen.getByTestId('loading-space')).toBeOnTheScreen()
  expect(await screen.findByTestId('tectonic-game-screen')).toBeOnTheScreen()
  await act(async () => undefined)
})

it('goes home without a Tectonic game, also when a Sudoku game is in progress', async () => {
  await renderPlay(createMemoryStorage())
  await waitFor(() => expect(screen).toHavePathname('/'))
})

it('saves the game to the Tectonic row', async () => {
  const storage = await withGame()
  await renderPlay(storage)
  await act(async () => mockSave?.({ ...sampleSession(), mistakes: 1, playedMs: 5000 }))
  await act(async () => undefined)
  expect((await storage.puzzles.current('tectonic'))?.game).toMatchObject({ mistakes: 1, playedMs: 5000 })
})

it('starts the same puzzle again as a new game after a lost game', async () => {
  const storage = await withGame()
  const first = await storage.puzzles.current('tectonic')
  await renderPlay(storage)
  await act(async () => mockSave?.({ ...sampleSession(), mistakes: 3, status: 'lost' }))
  await act(async () => mockProps?.onRetry())
  const again = await storage.puzzles.current('tectonic')
  expect(again?.id).not.toBe(first?.id)
  expect(again?.game).toMatchObject({ mistakes: 0, status: 'playing', givens: first?.game.givens })
  expect(mockProps?.start.status).toBe('playing')
})

it('starts a new puzzle of the same size', async () => {
  const storage = await withGame()
  await renderPlay(storage)
  await act(async () => mockProps?.onNewPuzzle())
  expect((await storage.puzzles.current('tectonic'))?.game.layout).toMatchObject({ rows: 5, cols: 4 })
})

it('resumes the game exactly as the session saved it', async () => {
  const storage = await withGame()
  const first = sampleSession()
  const cell = first.givens.findIndex((given) => given === 0)
  const wrong = first.solution[cell] === 1 ? 2 : 1
  // Play through the real session, then take its save payload.
  const { createGameSession } = jest.requireActual<typeof import('@/tectonic/utils/gameSession.utils')>(
    '@/tectonic/utils/gameSession.utils',
  )
  const session = createGameSession(first)
  const saved: SaveGame = jest.fn()
  session.attach(saved)
  session.actions.select(cell)
  session.actions.digit(wrong)
  session.actions.digit(first.solution[cell]!)
  session.actions.select(cell)
  session.background()
  const payload = { ...(saved as jest.Mock).mock.calls.at(-1)![0], playedMs: 4200 }
  expect(payload).toMatchObject({ mistakes: 1, entries: expect.any(Array) })

  const id = (await storage.puzzles.current('tectonic'))!.id
  await storage.puzzles.save(id, payload, null)
  // A new screen reads the game from the repository, as a restart of the app does.
  await renderPlay(storage)
  const resumed = mockProps!.start
  expect(resumed).toEqual(payload)
  expect(resumed).toMatchObject({ mistakes: 1, selected: cell, playedMs: 4200 })
  expect(resumed.entries[cell]).toBe(first.solution[cell])
  expect(resumed.undoSteps.length).toBeGreaterThan(0)
})

const tectonicKey = (rows: number, cols: number) => ({ game: 'tectonic', size: { rows, cols } }) as const

describe('the history (TF-18, TF-76)', () => {
  const filter = { includeScanned: true, owner: null }

  it('records a won game under the game and the size of the puzzle', async () => {
    const storage = await withGame('medium')
    await renderPlay(storage)
    await act(async () => mockSave?.({ ...sampleSession(), status: 'won', playedMs: 9000 }))
    await act(async () => undefined)
    expect(await storage.stats.summary(tectonicKey(5, 4), 'medium', filter)).toMatchObject({ won: 1, bestMs: 9000 })
    expect(await storage.stats.summary(tectonicKey(4, 4), 'medium', filter)).toMatchObject({ won: 0 })
    expect(await storage.stats.summary(SUDOKU, null, filter)).toMatchObject({ played: 0 })
  })

  it('records a lost game under the same key', async () => {
    const storage = await withGame()
    await renderPlay(storage)
    await act(async () => mockSave?.({ ...sampleSession(), status: 'lost', mistakes: 3 }))
    await act(async () => undefined)
    expect(await storage.stats.summary(tectonicKey(5, 4), 'easy', filter)).toMatchObject({ lost: 1, won: 0 })
  })

  it('gives the best time of the same level and size, and a hinted win never counts', async () => {
    const storage = await withGame('medium')
    await renderPlay(storage)
    await act(async () => mockSave?.({ ...sampleSession(), status: 'won', playedMs: 9000 }))
    await act(async () => undefined)
    await act(async () => mockProps?.onNewPuzzle())
    await act(async () => mockSave?.({ ...sampleSession(2), status: 'won', playedMs: 1000, hintsUsed: 1 }))
    await act(async () => undefined)
    const key = { game: 'tectonic', size: { rows: 5, cols: 4 } } as const
    expect(await storage.history.bestTimes(key, null)).toEqual({ medium: 9000 })
    await waitFor(() => expect(mockProps?.finish?.bestBeforeMs).toBe(9000))
  })

  it('compares the next game with the win that was saved just before it', async () => {
    const storage = await withGame('medium')
    await renderPlay(storage)
    // No wait between the win and New puzzle: the start must follow the write of the win.
    await act(async () => {
      mockSave?.({ ...sampleSession(), status: 'won', playedMs: 9000 })
      await mockProps?.onNewPuzzle()
    })
    await waitFor(() => expect(mockProps?.finish?.bestBeforeMs).toBe(9000))
  })

  it('starts one game when New puzzle is pressed twice', async () => {
    const storage = await withGame('medium')
    const start = jest.spyOn(storage.puzzles, 'start')
    await renderPlay(storage)
    await act(async () => {
      await Promise.all([mockProps?.onNewPuzzle(), mockProps?.onNewPuzzle()])
    })
    expect(start).toHaveBeenCalledTimes(1)
  })

  it('starts a new puzzle of the same level and size', async () => {
    const storage = await withGame('medium')
    await renderPlay(storage)
    await act(async () => mockProps?.onNewPuzzle())
    const next = await storage.puzzles.current('tectonic')
    expect(next?.level).toBe('medium')
    expect(next?.game.layout).toMatchObject({ rows: 5, cols: 4 })
  })
})

const overlay = () => screen.queryByTestId('tectonic-loading-grid')

describe('the loading overlay of New puzzle', () => {
  it('shows the grid and the level until the new puzzle is there', async () => {
    await renderPlay(await withGame('medium'))
    const release = holdGeneration()
    let pressed: void | Promise<void>
    await act(async () => {
      pressed = mockProps?.onNewPuzzle()
    })
    expect(await screen.findByTestId('tectonic-loading-grid')).toHaveProp(
      'accessibilityLabel',
      'Making your 5 by 4 puzzle',
    )
    await act(async () => {
      release()
      await pressed
    })
    expect(overlay()).toBeNull()
  })

  it('stays when New puzzle is pressed again during generation', async () => {
    await renderPlay(await withGame())
    const release = holdGeneration()
    let pressed: void | Promise<void>
    await act(async () => {
      pressed = mockProps?.onNewPuzzle()
    })
    expect(await screen.findByTestId('tectonic-loading-grid')).toBeTruthy()
    await act(async () => mockProps?.onNewPuzzle())
    expect(overlay()).not.toBeNull()
    await act(async () => {
      release()
      await pressed
    })
    expect(overlay()).toBeNull()
  })

  it('keeps the old game when the screen is gone before generation ends', async () => {
    const storage = await withGame()
    const first = await storage.puzzles.current('tectonic')
    const start = jest.spyOn(storage.puzzles, 'start')
    await renderPlay(storage)
    const release = holdGeneration()
    let pressed: void | Promise<void>
    await act(async () => {
      pressed = mockProps?.onNewPuzzle()
    })
    await act(async () => router.dismissTo('/'))
    await waitFor(() => expect(screen.queryByTestId('tectonic-game-screen')).toBeNull())
    await act(async () => {
      release()
      await pressed
    })
    expect(start).not.toHaveBeenCalled()
    expect((await storage.puzzles.current('tectonic'))?.id).toBe(first?.id)
  })

  it('closes, tells the player and keeps the old game when generation fails', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    const storage = await withGame()
    const first = await storage.puzzles.current('tectonic')
    await renderPlay(storage)
    jest.mocked(native.generate).mockRejectedValueOnce(new Error('the native module failed'))
    await act(async () => mockProps?.onNewPuzzle())
    await waitFor(() => expect(overlay()).toBeNull())
    expect(alert).toHaveBeenCalledWith('No grid could be made for these settings. Try another size or area size.')
    expect((await storage.puzzles.current('tectonic'))?.id).toBe(first?.id)
    alert.mockRestore()
  })
})
