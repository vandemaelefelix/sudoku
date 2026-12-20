// This import comes first. expo-router/testing-library mocks Reanimated again with the library mock, which has no
// useReducedMotion. Jest keeps a module that is already loaded, so the mock of jest.setup.ts stays.
// oxlint-disable-next-line import/no-unassigned-import -- the import loads the jest.setup.ts mock before expo-router/testing-library.
import 'react-native-reanimated'
import { router, Stack } from 'expo-router'
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library'
import { Alert, Text, type AlertButton } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import {
  createGame,
  generate,
  generateTectonic,
  grade,
  hintMessage,
  makeTectonicPuzzle,
  planHint,
  planTectonicHint,
  tectonicRegionSizeOf,
  TECTONIC_HINT_TECHNIQUE_ID,
  type Game,
} from '@sudoku/core'
import { sampleSession } from '@/tectonic/sample.testkit'
import { createAppIntl } from '@/i18n/utils/intl.utils'
import { hintText } from '@/utils/hintText.utils'
import { formatPuzzleNumber } from '@/sudoku/utils/finish.utils'
import { createMemoryStorage, type GameStorage } from '@/storage'
import { newGame, nearlyWon, wonGame } from '@/storage/contract/fixtures.testkit'
import GameRoute from '@/app/game'
import HomeRoute from '@/app/index'
import ScanRoute from '@/app/scan'
import SettingsRoute from '@/app/settings'
import TectonicRoute from '@/app/tectonic'
import TectonicCorrectRoute from '@/app/tectonic/correct'
import type { ScanData } from '@/tectonic/utils/correction.utils'
import { checkTectonicPlay } from '@/tectonic/utils/play.utils'
import { offeredScan, offerScan } from '@/tectonic/utils/scanHandoff'
import TechniqueRoute from '@/app/techniques/[technique]'
import TechniquesRoute from '@/app/techniques/index'
import TectonicTechniqueRoute from '@/app/tectonic/techniques/[id]'
import TectonicTechniquesRoute from '@/app/tectonic/techniques/index'
import { FeatureFlagsContext } from '@/hooks/useFeatureFlags'
import { GameStorageContext } from '@/storage/hooks/useGameStorage'
import { OwnerContext } from '@/storage/hooks/useOwner'

// expo-router/testing-library adds this matcher at runtime, but it ships no type for it.
declare global {
  namespace jest {
    interface Matchers<R> {
      toHavePathname(pathname: string): R
    }
  }
}

function renderApp(storage: GameStorage = createMemoryStorage(), owner: string | null = null) {
  renderRouter({
    _layout: () => (
      <GameStorageContext value={storage}>
        <FeatureFlagsContext value={new Set(['tectonic'] as const)}>
          <OwnerContext value={owner}>
            <Stack screenOptions={{ headerShown: false }} />
          </OwnerContext>
        </FeatureFlagsContext>
      </GameStorageContext>
    ),
    index: HomeRoute,
    game: GameRoute,
    scan: ScanRoute,
    settings: SettingsRoute,
    'techniques/index': TechniquesRoute,
    'techniques/[technique]': TechniqueRoute,
    tectonic: TectonicRoute,
    'tectonic/correct': TectonicCorrectRoute,
    'tectonic/techniques/index': TectonicTechniquesRoute,
    'tectonic/techniques/[id]': TectonicTechniqueRoute,
  })
  return storage
}

// The board draws the grid after it knows its size.
const layOutBoard = async () =>
  fireEvent(await screen.findByTestId('board'), 'layout', { nativeEvent: { layout: { width: 358, height: 358 } } })

async function inProgress(storage: GameStorage) {
  const progress = await storage.puzzles.current('sudoku')
  if (progress === null) throw new Error('No game in progress')
  return progress
}

async function startGame(storage: GameStorage, name = 'Easy') {
  fireEvent.press(await screen.findByRole('button', { name }))
  await waitFor(() => expect(screen).toHavePathname('/game'))
  await layOutBoard()
  return inProgress(storage)
}

/** Answers each Alert with the button of that text. */
function answerAlert(text: string) {
  return jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((button) => button.text === text)?.onPress?.()
  })
}

// A key with all nine of its digits placed is disabled, so the wrong digits come from the keys that still work.
function loseGame(game: Game) {
  const cell = game.givens.findIndex((digit) => digit === 0)
  const wrong = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .filter((digit) => digit !== game.solution[cell])
    .filter((digit) => game.givens.filter((given) => given === digit).length < 9)
    .slice(0, 3)
  fireEvent.press(screen.getByTestId(`cell-${cell}`))
  for (const digit of wrong) fireEvent.press(screen.getByLabelText(`Enter ${digit}`))
}

// A key is disabled only when all nine of its digits are placed, so the key of each open cell still works.
function winGame(game: Game) {
  game.givens.forEach((given, cell) => {
    if (given !== 0) return
    fireEvent.press(screen.getByTestId(`cell-${cell}`))
    fireEvent.press(screen.getByLabelText(`Enter ${game.solution[cell]}`))
  })
}

async function waitForLostEntry(storage: GameStorage) {
  await waitFor(async () => expect(await storage.history.list(null)).toMatchObject([{ result: 'lost' }]))
}

// Jest runs as a development build, so PlayScreen logs every save. Only that log is silenced.
const log = console.log
beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].startsWith('[storage] saved in ')) return
    log(...args)
  })
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.mocked(useReducedMotion).mockReturnValue(false)
})

it('opens on the home screen without Continue when no game is in progress', async () => {
  renderApp()
  expect(await screen.findByRole('button', { name: 'Easy' })).toBeTruthy()
  expect(screen).toHavePathname('/')
  expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull()
})

it('starts a new game at the tapped level and saves it', async () => {
  const storage = renderApp()
  const progress = await startGame(storage)
  expect(progress).toMatchObject({ level: 'easy', source: 'generated' })
  expect(grade(progress.game.givens).level).toBe('easy')
  expect(screen.getAllByTestId(/^cell-\d+$/)).toHaveLength(81)
  expect((await inProgress(storage)).seed).toEqual(expect.any(Number))
})

it('a double tap on a level starts one game', async () => {
  const storage = createMemoryStorage()
  const start = jest.spyOn(storage.puzzles, 'start')
  renderApp(storage)
  const easy = await screen.findByRole('button', { name: 'Easy' })
  fireEvent.press(easy)
  fireEvent.press(easy)
  await waitFor(() => expect(screen).toHavePathname('/game'))
  expect(start).toHaveBeenCalledTimes(1)
})

it('saves a move, and Continue resumes the move', async () => {
  const storage = renderApp()
  const { game } = await startGame(storage)
  const cell = game.givens.findIndex((digit) => digit === 0)
  const digit = game.solution[cell] ?? 0
  fireEvent.press(screen.getByTestId(`cell-${cell}`))
  fireEvent.press(screen.getByLabelText(`Enter ${digit}`))
  await waitFor(async () => expect((await inProgress(storage)).game.entries[cell]).toBe(digit))

  fireEvent.press(screen.getByLabelText('Back to home'))
  fireEvent.press(await screen.findByRole('button', { name: 'Continue, Easy' }))
  await waitFor(() => expect(screen).toHavePathname('/game'))
  await layOutBoard()
  expect(screen.getByTestId(`cell-${cell}`).props.accessibilityLabel).toMatch(new RegExp(`, ${digit}$`))
})

it('a double tap on Continue opens one game screen', async () => {
  const storage = createMemoryStorage()
  const { givens, solution } = generate('easy', 5)
  await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: createGame({ givens, solution }),
    owner: null,
  })
  renderApp(storage)
  const resume = await screen.findByRole('button', { name: 'Continue, Easy' })
  fireEvent.press(resume)
  fireEvent.press(resume)
  await waitFor(() => expect(screen).toHavePathname('/game'))
  await layOutBoard()
  expect(screen.getAllByTestId('board', { includeHiddenElements: true })).toHaveLength(1)
  const cell = givens.findIndex((digit) => digit === 0)
  const digit = solution[cell] ?? 0
  fireEvent.press(screen.getByTestId(`cell-${cell}`))
  fireEvent.press(screen.getByLabelText(`Enter ${digit}`))
  await waitFor(async () => expect((await inProgress(storage)).game.entries[cell]).toBe(digit))
  fireEvent.press(screen.getByLabelText('Back to home'))
  await waitFor(() => expect(screen).toHavePathname('/'))
  await screen.findByRole('button', { name: 'Continue, Easy' })
  expect((await inProgress(storage)).game.entries[cell]).toBe(digit)
})

it('Continue resumes the time played', async () => {
  const storage = createMemoryStorage()
  const { givens, solution } = generate('medium', 7)
  await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'medium',
    source: 'generated',
    game: { ...createGame({ givens, solution }), playedMs: 65_000 },
    owner: null,
  })
  renderApp(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'Continue, Medium' }))
  expect(await screen.findByLabelText('Pause, time 01:05')).toBeTruthy()
})

it('selecting a cell does not save', async () => {
  const storage = createMemoryStorage()
  renderApp(storage)
  const { game } = await startGame(storage)
  const save = jest.spyOn(storage.puzzles, 'save')
  const open = game.givens.findIndex((digit) => digit === 0)
  fireEvent.press(screen.getByTestId(`cell-${open}`))
  fireEvent.press(screen.getByTestId('cell-0'))
  expect(save).not.toHaveBeenCalled()
})

it('the moves show at once while a save hangs', async () => {
  const storage = createMemoryStorage()
  renderApp(storage)
  const { game } = await startGame(storage)
  const save = jest.spyOn(storage.puzzles, 'save').mockReturnValue(new Promise<void>(() => undefined))
  const open = game.givens
    .map((digit, cell) => (digit === 0 ? cell : -1))
    .filter((cell) => cell !== -1)
    .slice(0, 3)
  for (const cell of open) {
    fireEvent.press(screen.getByTestId(`cell-${cell}`))
    fireEvent.press(screen.getByLabelText(`Enter ${game.solution[cell] ?? 0}`))
  }
  for (const cell of open) {
    expect(screen.getByTestId(`cell-${cell}`).props.accessibilityLabel).toMatch(new RegExp(`, ${game.solution[cell]}$`))
  }
  // The first write hangs, so the newer moves wait in one slot and are not written yet.
  expect(save).toHaveBeenCalledTimes(1)
})

it('asks before a new game replaces the game in progress, then discards it without history', async () => {
  const storage = renderApp()
  const first = await startGame(storage)
  fireEvent.press(screen.getByLabelText('Back to home'))
  const alert = answerAlert('New game')
  await screen.findByRole('button', { name: 'Continue, Easy' })
  const second = await startGame(storage, 'Hard')
  expect(alert).toHaveBeenCalledWith('Start a new Sudoku game?', 'Your current Sudoku game ends.', expect.any(Array))
  expect(second.id).not.toBe(first.id)
  expect(second.level).toBe('hard')
  expect(await storage.history.list(null)).toEqual([])
})

it('keeps the game in progress when the player cancels', async () => {
  const storage = renderApp()
  const first = await startGame(storage)
  fireEvent.press(screen.getByLabelText('Back to home'))
  // Continue shows after the home focus read, so the level tap asks first.
  await screen.findByRole('button', { name: 'Continue, Easy' })
  const start = jest.spyOn(storage.puzzles, 'start')
  const alert = answerAlert('Cancel')
  fireEvent.press(screen.getByRole('button', { name: 'Hard' }))
  await waitFor(() => expect(alert).toHaveBeenCalled())
  // An ignored cancel starts the game in a later microtask. This flush lets that start happen before the checks.
  await act(() => jest.advanceTimersByTimeAsync(0))
  expect(start).not.toHaveBeenCalled()
  expect(screen).toHavePathname('/')
  expect((await inProgress(storage)).id).toBe(first.id)
})

it('does not ask when no game is in progress', async () => {
  const alert = jest.spyOn(Alert, 'alert')
  const storage = renderApp()
  await startGame(storage)
  expect(alert).not.toHaveBeenCalled()
})

it('stays on the home screen when the game does not start', async () => {
  const storage = createMemoryStorage()
  jest.spyOn(storage.puzzles, 'start').mockRejectedValueOnce(new Error('disk full'))
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  renderApp(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'Easy' }))
  await waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining('[storage] The game does not start')))
  expect(screen).toHavePathname('/')
})

it('opens the scan flow', async () => {
  renderApp()
  fireEvent.press(await screen.findByRole('button', { name: 'Scan a puzzle' }))
  expect(await screen.findByTestId('camera')).toBeTruthy()
  expect(screen).toHavePathname('/scan')
})

it('opens the Tectonic scan from the same link on the Tectonic side', async () => {
  renderApp()
  fireEvent.press(await screen.findByTestId('home-game-tectonic'))
  fireEvent.press(await screen.findByRole('button', { name: 'Scan a puzzle' }))
  expect(await screen.findByTestId('tectonic-scan-screen')).toBeTruthy()
  expect(screen.queryByTestId('shutter')).toBeNull()
  expect(screen).toHavePathname('/scan')
  // The side is a saved setting: put it back for the next test.
  fireEvent.press(screen.getByTestId('scan-close'))
  fireEvent.press(await screen.findByTestId('home-game-sudoku'))
})

it('opens Settings', async () => {
  renderApp()
  fireEvent.press(await screen.findByRole('button', { name: 'Settings' }))
  await waitFor(() => expect(screen).toHavePathname('/settings'))
  expect(screen.getByRole('header', { name: 'Settings' })).toBeTruthy()
  expect(screen.getByRole('header', { name: 'Assists' })).toBeTruthy()
  fireEvent.press(screen.getByRole('button', { name: 'Back' }))
  await waitFor(() => expect(screen).toHavePathname('/'))
  expect(await screen.findByRole('button', { name: 'Easy' })).toBeTruthy()
})

it('a double tap on Settings opens one Settings screen', async () => {
  renderApp()
  const settings = await screen.findByRole('button', { name: 'Settings' })
  fireEvent.press(settings)
  fireEvent.press(settings)
  await waitFor(() => expect(screen).toHavePathname('/settings'))
  fireEvent.press(screen.getByRole('button', { name: 'Back' }))
  await waitFor(() => expect(screen).toHavePathname('/'))
})

it('New puzzle after a scanned game saves a generated game', async () => {
  const storage = createMemoryStorage()
  const { givens, solution } = generate('easy', 11)
  await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'scanned',
    game: createGame({ givens, solution }),
    owner: null,
  })
  renderApp(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'Continue, Easy' }))
  await waitFor(() => expect(screen).toHavePathname('/game'))
  await layOutBoard()
  const lost = await inProgress(storage)
  loseGame(lost.game)
  await waitForLostEntry(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'New puzzle' }))
  await waitFor(() => expect(screen.queryByTestId('game-over')).toBeNull())
  const next = await inProgress(storage)
  expect(next.id).not.toBe(lost.id)
  expect(next.source).toBe('generated')
})

it('New puzzle starts a new game at the same level, and the lost game is in the history', async () => {
  const storage = renderApp()
  const lost = await startGame(storage, 'Medium')
  loseGame(lost.game)
  await waitForLostEntry(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'New puzzle' }))
  await waitFor(() => expect(screen.queryByTestId('game-over')).toBeNull())
  const next = await inProgress(storage)
  expect(next.id).not.toBe(lost.id)
  expect(next.level).toBe('medium')
  expect(next.seed).toEqual(expect.any(Number))
  expect(await storage.history.list(null)).toMatchObject([{ id: lost.id, level: 'medium', result: 'lost' }])
  await layOutBoard()
  expect(screen.getAllByTestId(/^cell-\d+$/)).toHaveLength(81)
})

it('Try this puzzle again starts the same puzzle as a new saved game', async () => {
  const storage = renderApp()
  const lost = await startGame(storage)
  loseGame(lost.game)
  await waitForLostEntry(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'Try this puzzle again' }))
  await waitFor(() => expect(screen.queryByTestId('game-over')).toBeNull())
  const retried = await inProgress(storage)
  expect(retried.id).not.toBe(lost.id)
  expect(retried.game.givens).toEqual(lost.game.givens)
  expect(retried.game.mistakes).toBe(0)
  expect(retried.seed).toBe(lost.seed)
  expect(await storage.history.list(null)).toHaveLength(1)
})

it('Try this puzzle again keeps the start entries', async () => {
  const storage = createMemoryStorage()
  const { givens, solution } = generate('easy', 11)
  // loseGame plays the first empty cell, so the start entries go on the two empty cells after it.
  const scanned = givens.flatMap((digit, cell) => (digit === 0 ? [cell] : [])).slice(1, 3)
  const entries = givens.map((_, cell) => (scanned.includes(cell) ? (solution[cell] ?? 0) : 0))
  await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'scanned',
    game: createGame({ givens, solution, entries }),
    owner: null,
  })
  renderApp(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'Continue, Easy' }))
  await waitFor(() => expect(screen).toHavePathname('/game'))
  await layOutBoard()
  const lost = await inProgress(storage)
  loseGame(lost.game)
  await waitForLostEntry(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'Try this puzzle again' }))
  await waitFor(() => expect(screen.queryByTestId('game-over')).toBeNull())
  const retried = await inProgress(storage)
  expect(retried.id).not.toBe(lost.id)
  expect(retried.source).toBe('scanned')
  expect(retried.game.entries).toEqual(entries)
  expect(retried.game.mistakes).toBe(0)
  await layOutBoard()
  for (const cell of scanned) {
    expect(screen.getByTestId(`cell-${cell}`).props.accessibilityLabel).toMatch(new RegExp(`, ${solution[cell]}$`))
  }
})

it('Back to home after a loss shows no Continue', async () => {
  const storage = renderApp()
  const lost = await startGame(storage)
  loseGame(lost.game)
  await waitForLostEntry(storage)
  fireEvent.press(within(await screen.findByTestId('game-over-sheet')).getByRole('button', { name: 'Back to home' }))
  await waitFor(() => expect(screen).toHavePathname('/'))
  expect(await screen.findByRole('button', { name: 'Easy' })).toBeTruthy()
  expect(await storage.puzzles.current('sudoku')).toBeNull()
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull())
})

it('a won game shows the finish card, and New puzzle starts a new game at the same level', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  const storage = renderApp()
  const won = await startGame(storage, 'Medium')
  winGame(won.game)
  await screen.findByTestId('finish')
  expect(screen.getByText('Solved · Medium')).toBeTruthy()
  expect(screen.getByText('New best')).toBeTruthy()
  expect(screen.getByText(`Puzzle ${formatPuzzleNumber(won.seed ?? -1)}`)).toBeTruthy()
  await waitFor(async () =>
    expect(await storage.history.list(null)).toMatchObject([{ id: won.id, result: 'won', seed: won.seed }]),
  )
  fireEvent.press(await screen.findByRole('button', { name: 'New puzzle' }))
  await waitFor(() => expect(screen.queryByTestId('finish')).toBeNull())
  const next = await inProgress(storage)
  expect(next.id).not.toBe(won.id)
  expect(next.level).toBe('medium')
})

it('the finish card shows no New best when the stored best time is not beaten', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  const storage = createMemoryStorage()
  const earlier = await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: newGame(),
    owner: null,
  })
  await storage.puzzles.save(earlier.id, wonGame(0), null)
  renderApp(storage)
  const won = await startGame(storage)
  winGame(won.game)
  await screen.findByTestId('finish')
  expect(screen.queryByText('New best')).toBeNull()
})

it('the next game compares against the best time of the game that just finished', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  const storage = createMemoryStorage()
  // The first game is one move from won, so only the second game is played in full: two full games pass the 5 s limit.
  await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: nearlyWon(),
    owner: null,
  })
  renderApp(storage)
  fireEvent.press(await screen.findByRole('button', { name: 'Continue, Easy' }))
  await waitFor(() => expect(screen).toHavePathname('/game'))
  await layOutBoard()
  fireEvent.press(screen.getByTestId('cell-2'))
  fireEvent.press(screen.getByLabelText('Enter 4'))
  await screen.findByText('New best')
  fireEvent.press(await screen.findByRole('button', { name: 'New puzzle' }))
  await waitFor(() => expect(screen.queryByTestId('finish')).toBeNull())
  await layOutBoard()
  const second = await inProgress(storage)
  winGame(second.game)
  await screen.findByTestId('finish')
  // Both games take 0 ms of play in Jest, and an equal time is not a new best.
  expect(screen.queryByText('New best')).toBeNull()
})

it('Back to home on the finish card shows no Continue', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  const storage = renderApp()
  const won = await startGame(storage)
  winGame(won.game)
  await screen.findByTestId('finish')
  fireEvent.press(within(screen.getByTestId('finish')).getByRole('button', { name: 'Back to home' }))
  await waitFor(() => expect(screen).toHavePathname('/'))
  expect(await screen.findByRole('button', { name: 'Easy' })).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull())
})

it('starts and finishes a game for the signed-in owner', async () => {
  const storage = createMemoryStorage()
  const start = jest.spyOn(storage.puzzles, 'start')
  renderApp(storage, 'user-alice')
  const lost = await startGame(storage, 'Medium')
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ owner: 'user-alice' }))
  loseGame(lost.game)
  await waitFor(async () =>
    expect(await storage.history.list('user-alice')).toMatchObject([{ id: lost.id, result: 'lost' }]),
  )
  expect(await storage.history.list(null)).toEqual([])
})

describe('the techniques screen', () => {
  it('opens from Settings, and lists the pages of the techniques', async () => {
    renderApp()
    fireEvent.press(await screen.findByRole('button', { name: 'Settings' }))
    fireEvent.press(await screen.findByRole('button', { name: 'Techniques' }))
    await waitFor(() => expect(screen).toHavePathname('/techniques'))
    fireEvent.press(screen.getByRole('button', { name: 'X-wing' }))
    await waitFor(() => expect(screen).toHavePathname('/techniques/xWing'))
    expect(screen.getByRole('header', { name: 'X-wing' })).toBeTruthy()
  })

  it('opens the Tectonic page from the hint card, and Back returns to the open hint with the game intact', async () => {
    const storage = renderApp()
    const game = sampleSession()
    await storage.puzzles.start({ gameType: 'tectonic', level: 'easy', source: 'generated', game, owner: null })
    act(() => router.push('/tectonic'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    fireEvent(await screen.findByTestId('tectonic-board'), 'layout', {
      nativeEvent: { layout: { width: 358, height: 480 } },
    })
    const plan = planTectonicHint(game)
    if (plan?.kind !== 'steps') throw new Error('expected a plan with steps')
    fireEvent.press(screen.getByTestId('tectonic-tool-hint'))
    fireEvent.press(screen.getByTestId('tectonic-hint-more'))
    const text = screen.getByTestId('tectonic-hint-text').props.children[0] as string
    fireEvent.press(screen.getByTestId('tectonic-hint-learn'))
    await waitFor(() =>
      expect(screen).toHavePathname(`/tectonic/techniques/${TECTONIC_HINT_TECHNIQUE_ID[plan.steps[0]!.technique]}`),
    )
    expect(screen.getByTestId('tectonic-learn-example')).toBeTruthy()
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    expect(screen.getByTestId('tectonic-hint-card')).toBeTruthy()
    expect(screen.getByTestId('tectonic-hint-text').props.children[0]).toBe(text)
    expect(screen.getByTestId('tectonic-hint-rung-2-on')).toBeTruthy()
  })

  it('says so for an unknown Tectonic technique id', async () => {
    renderApp()
    act(() => router.push('/tectonic/techniques/tectonic.technique.nope'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic/techniques/tectonic.technique.nope'))
    expect(screen.getByText('This technique is not in the app.')).toBeTruthy()
    expect(screen.queryByTestId('tectonic-learn-page')).toBeNull()
  })

  it('opens the Tectonic list from Settings when home shows Tectonic, and a page from the list', async () => {
    renderApp()
    fireEvent.press(await screen.findByTestId('home-game-tectonic'))
    fireEvent.press(await screen.findByRole('button', { name: 'Settings' }))
    fireEvent.press(await screen.findByRole('button', { name: 'Techniques' }))
    await waitFor(() => expect(screen).toHavePathname('/tectonic/techniques'))
    expect(screen.getByTestId('tectonic-learn-list')).toBeTruthy()
    fireEvent.press(screen.getByRole('button', { name: 'Hidden subset' }))
    await waitFor(() => expect(screen).toHavePathname('/tectonic/techniques/tectonic.technique.hiddenSubset'))
    expect(screen.getByRole('header', { name: 'Hidden subset' })).toBeTruthy()
    expect(screen.getByTestId('tectonic-learn-example')).toBeTruthy()
    // The side is a saved setting: put it back for the next test.
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    fireEvent.press(await screen.findByTestId('home-game-sudoku'))
  })

  it('opens the page of the hint technique from the card, and Back returns to the open hint', async () => {
    const storage = renderApp()
    const { game } = await startGame(storage)
    const plan = planHint(game)
    if (plan?.kind !== 'steps') throw new Error('expected a plan with steps')
    const technique = plan.steps[0]!.technique
    fireEvent.press(screen.getByLabelText('Hint'))
    fireEvent.press(screen.getByRole('button', { name: 'More help' }))
    fireEvent.press(screen.getByRole('link', { name: 'Learn more' }))
    await waitFor(() => expect(screen).toHavePathname(`/techniques/${technique}`))
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen).toHavePathname('/game'))
    expect(screen.getByTestId('hint-card')).toBeTruthy()
    // The rung text ends with the inline link, so the match is not exact.
    expect(screen.getByText(hintText(createAppIntl('en'), hintMessage(plan, 0, 2)), { exact: false })).toBeTruthy()
  })
})

describe('the Tectonic correction screen', () => {
  it('shows the offered scan and goes home when none is offered', async () => {
    renderApp()
    offerScan(null)
    act(() => router.push('/tectonic/correct'))
    await waitFor(() => expect(screen).toHavePathname('/'))
    offerScan({
      rows: 1,
      cols: 2,
      edges: [{ r: 0, c: 0, down: false, thick: true, confidence: 1 }],
      uncertain: [0],
    })
    act(() => router.push('/tectonic/correct'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic/correct'))
    expect(screen.getByTestId('tectonic-correct-screen')).toBeTruthy()
    // Back clears the offer, and the next visit goes home.
    fireEvent.press(screen.getByRole('button', { name: 'Back' }))
    expect(offeredScan()).toBeNull()
    offerScan(null)
  })
})

describe('the Tectonic play gate after the correction screen', () => {
  const made = generateTectonic(1, 5, 4, 'medium')

  // The scan of the generated puzzle: a wall on each edge between two regions, the givens as printed digits.
  function scanOf(givens: readonly number[]): ScanData {
    const { rows, cols, regionOf } = made.layout
    const edges: ScanData['edges'][number][] = []
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = r * cols + c
        if (c + 1 < cols) edges.push({ r, c, down: false, thick: regionOf[cell] !== regionOf[cell + 1], confidence: 1 })
        if (r + 1 < rows)
          edges.push({ r, c, down: true, thick: regionOf[cell] !== regionOf[cell + cols], confidence: 1 })
      }
    }
    return { rows, cols, edges, uncertain: [], givens }
  }

  // Two givens that fit and clash with nothing, yet leave no solution.
  function noSolutionGivens(): number[] {
    for (const cell of made.givens.keys()) {
      if (made.givens[cell] !== 0) continue
      for (let digit = 1; digit <= tectonicRegionSizeOf(made.layout, cell); digit++) {
        const givens = made.givens.map((old, n) => (n === cell ? digit : old))
        const check = checkTectonicPlay(
          makeTectonicPuzzle(made.layout, givens),
          givens.map(() => 0),
        )
        if (!check.ok && check.block === 'none') return givens
      }
    }
    throw new Error('No fixture')
  }

  async function openCorrection(storage: GameStorage, givens: readonly number[]) {
    renderApp(storage)
    offerScan(scanOf(givens))
    act(() => router.push('/tectonic/correct'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic/correct'))
    fireEvent.press(screen.getByTestId('tectonic-correct-continue'))
  }

  it('clears the offered scan when the screen unmounts, as on a hardware back', async () => {
    await openCorrection(
      createMemoryStorage(),
      made.givens.map(() => 0),
    )
    await screen.findByTestId('tectonic-correct-block-several')
    expect(offeredScan()).not.toBeNull()
    act(() => router.dismissTo('/'))
    await waitFor(() => expect(offeredScan()).toBeNull())
  })

  it('starts a unique scan as a scanned game at the level of its grade', async () => {
    const storage = createMemoryStorage()
    await openCorrection(storage, made.givens)
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    expect(await storage.puzzles.current('tectonic')).toMatchObject({ source: 'scanned', level: made.level })
  })

  it('blocks a scan with several solutions and lets the player correct it', async () => {
    const storage = createMemoryStorage()
    await openCorrection(
      storage,
      made.givens.map(() => 0),
    )
    expect(await screen.findByTestId('tectonic-correct-block-several')).toBeTruthy()
    expect(screen).toHavePathname('/tectonic/correct')
    expect(await storage.puzzles.current('tectonic')).toBeNull()
    fireEvent(screen.getByTestId('tectonic-correct-board'), 'layout', {
      nativeEvent: { layout: { width: 358, height: 400 } },
    })
    fireEvent.press(screen.getByTestId('tectonic-cell-0'))
    fireEvent.press(screen.getByTestId('tectonic-correct-key-1'))
    expect(screen.queryByTestId('tectonic-correct-block-several')).toBeNull()
  })

  it('blocks a scan with no solution', async () => {
    const storage = createMemoryStorage()
    await openCorrection(storage, noSolutionGivens())
    expect(await screen.findByTestId('tectonic-correct-block-none')).toBeTruthy()
    expect(await storage.puzzles.current('tectonic')).toBeNull()
  })

  it('asks before a scan replaces the Tectonic game in progress', async () => {
    const storage = createMemoryStorage()
    const live = await storage.puzzles.start({
      gameType: 'tectonic',
      level: 'easy',
      source: 'generated',
      game: sampleSession(),
      owner: null,
    })
    const alert = answerAlert('Cancel')
    await openCorrection(storage, made.givens)
    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith('Start a new Tectonic game?', expect.any(String), expect.any(Array)),
    )
    expect(screen).toHavePathname('/tectonic/correct')
    expect((await storage.puzzles.current('tectonic'))?.id).toBe(live.id)
    alert.mockRestore()
    answerAlert('New game')
    fireEvent.press(screen.getByTestId('tectonic-correct-continue'))
    await waitFor(() => expect(screen).toHavePathname('/tectonic'))
    expect((await storage.puzzles.current('tectonic'))?.source).toBe('scanned')
  })
})

describe('without the Tectonic flag', () => {
  it('sends the Tectonic routes home', async () => {
    renderRouter(
      {
        _layout: () => <Stack screenOptions={{ headerShown: false }} />,
        index: () => <Text>home</Text>,
        tectonic: TectonicRoute,
      },
      { initialUrl: '/tectonic' },
    )
    await waitFor(() => expect(screen).toHavePathname('/'))
    expect(screen.getByText('home')).toBeTruthy()
  })
})
