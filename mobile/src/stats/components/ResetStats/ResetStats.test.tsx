import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'
import { createMemoryStorage, SUDOKU } from '@/storage'
import { GameStorageContext } from '@/storage/hooks/useGameStorage'
import { OwnerContext } from '@/storage/hooks/useOwner'
import { newGame, tectonicGame, tectonicWon, wonGame } from '@/storage/contract/fixtures.testkit'
import { ResetStats } from './ResetStats'

const TECTONIC = { game: 'tectonic', size: { rows: 1, cols: 2 } } as const

afterEach(() => jest.restoreAllMocks())

function renderReset(onReset = jest.fn(), owner: string | null = null) {
  const storage = createMemoryStorage()
  render(
    <GameStorageContext value={storage}>
      <OwnerContext value={owner}>
        <ResetStats onReset={onReset} />
      </OwnerContext>
    </GameStorageContext>,
  )
  return { storage, onReset }
}

async function answer(label: string, scope = 'Reset all stats') {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
  fireEvent.press(screen.getByRole('button', { name: scope }))
  const buttons = alert.mock.calls[0]?.[2] as AlertButton[]
  await act(async () => buttons.find((button) => button.text === label)?.onPress?.())
}

it('asks before it deletes, and deletes nothing when the player cancels', async () => {
  const { storage, onReset } = renderReset()
  const { id } = await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: newGame(),
    owner: null,
  })
  await storage.puzzles.save(id, wonGame(60_000), null)
  await answer('Cancel')
  await expect(storage.history.list(null)).resolves.toHaveLength(1)
  expect(onReset).not.toHaveBeenCalled()
})

it('deletes the history and tells the screen when the player confirms', async () => {
  const { storage, onReset } = renderReset()
  const { id } = await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: newGame(),
    owner: null,
  })
  await storage.puzzles.save(id, wonGame(60_000), null)
  await answer('Reset')
  await expect(storage.history.list(null)).resolves.toEqual([])
  expect(onReset).toHaveBeenCalledTimes(1)
})

it('deletes only the history of the signed-in owner', async () => {
  const { storage } = renderReset(jest.fn(), 'user-alice')
  for (const owner of ['user-alice', null]) {
    // oxlint-disable-next-line no-await-in-loop -- the fake gives ids in call order, so the games start one by one.
    const { id } = await storage.puzzles.start({
      gameType: 'sudoku',
      level: 'easy',
      source: 'generated',
      game: newGame(),
      owner,
    })
    // oxlint-disable-next-line no-await-in-loop -- the save belongs to the start above.
    await storage.puzzles.save(id, wonGame(60_000), owner)
  }
  await answer('Reset')
  await expect(storage.history.list('user-alice')).resolves.toEqual([])
  await expect(storage.history.list(null)).resolves.toHaveLength(1)
})

async function finishIn(storage: ReturnType<typeof createMemoryStorage>, gameType: 'sudoku' | 'tectonic') {
  const { id } =
    gameType === 'sudoku'
      ? await storage.puzzles.start({ gameType, level: 'easy', source: 'generated', game: newGame(), owner: null })
      : await storage.puzzles.start({ gameType, level: 'easy', source: 'generated', game: tectonicGame(), owner: null })
  if (gameType === 'sudoku') await storage.puzzles.save(id, wonGame(60_000), null)
  else await storage.puzzles.save(id, tectonicWon(), null)
}

it('resets only Tectonic from its own button, and names the game in the question', async () => {
  const { storage, onReset } = renderReset()
  await finishIn(storage, 'sudoku')
  await finishIn(storage, 'tectonic')
  await answer('Reset', 'Reset Tectonic stats')
  await expect(storage.history.bestTimes(SUDOKU, null)).resolves.toEqual({ easy: 60_000 })
  await expect(storage.history.bestTimes(TECTONIC, null)).resolves.toEqual({})
  await expect(storage.history.list(null)).resolves.toHaveLength(1)
  expect(onReset).toHaveBeenCalledTimes(1)
})

it('resets only Sudoku from its own button', async () => {
  const { storage } = renderReset()
  await finishIn(storage, 'sudoku')
  await finishIn(storage, 'tectonic')
  await answer('Reset', 'Reset Sudoku stats')
  await expect(storage.history.bestTimes(SUDOKU, null)).resolves.toEqual({})
  // tectonicGame() is 1 x 2 (not a preset size), so check history instead of bestTimes (ADR-036).
  await expect(storage.history.list(null)).resolves.toMatchObject([{ result: 'won', playedMs: 9_000 }])
})

it('has a testID on each of the three buttons', () => {
  renderReset()
  for (const id of ['reset-stats-sudoku', 'reset-stats-tectonic', 'reset-stats-all']) {
    expect(screen.getByTestId(id)).toBeTruthy()
  }
})
