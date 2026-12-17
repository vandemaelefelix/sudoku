import { createMemoryStorage } from '@/storage'
import { ALICE, newGame, remote, sending, wonGame } from '@/storage/contract/fixtures.testkit'
import { loadHomeStats } from './homeStats.utils'

it('gives no win rate and no streak on a device without games', async () => {
  const { stats } = createMemoryStorage()
  await expect(loadHomeStats(stats, { includeScanned: false, owner: null })).resolves.toEqual({
    winRate: null,
    played: 0,
    streak: 0,
  })
})

it('gives the win rate, the games played and the current streak of all levels', async () => {
  const storage = createMemoryStorage()
  const { id } = await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: newGame(),
    owner: null,
  })
  await storage.puzzles.save(id, wonGame(60_000), null)
  await expect(loadHomeStats(storage.stats, { includeScanned: false, owner: null })).resolves.toEqual({
    winRate: 1,
    played: 1,
    streak: 1,
  })
})

it('counts only the games of the owner of the filter', async () => {
  const storage = createMemoryStorage()
  const { id } = await storage.puzzles.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: newGame(),
    owner: 'user-alice',
  })
  await storage.puzzles.save(id, wonGame(60_000), 'user-alice')
  await expect(loadHomeStats(storage.stats, { includeScanned: false, owner: null })).resolves.toMatchObject({
    played: 0,
  })
  await expect(loadHomeStats(storage.stats, { includeScanned: false, owner: 'user-alice' })).resolves.toMatchObject({
    played: 1,
  })
})

async function seeded() {
  const storage = createMemoryStorage()
  await storage.history.applySyncPage(
    sending(ALICE, [
      remote(1, { playedMs: 90_000 }),
      remote(2, { game: 'tectonic', rows: 8, cols: 7, playedMs: 60_000 }),
      remote(3, { game: 'tectonic', rows: 5, cols: 4, playedMs: 30_000 }),
      remote(4, { game: 'tectonic', rows: 5, cols: 4, result: 'lost' }),
    ]),
  )
  return storage
}
const alice = { includeScanned: false, owner: ALICE }

describe('the Tectonic side', () => {
  it('adds up the sizes of Tectonic and leaves the Sudoku games out', async () => {
    const { stats } = await seeded()
    await expect(loadHomeStats(stats, alice, 'tectonic')).resolves.toMatchObject({ played: 3, winRate: 2 / 3 })
    await expect(loadHomeStats(stats, alice, 'sudoku')).resolves.toMatchObject({ played: 1, winRate: 1 })
  })

  it('shares the streak between the games', async () => {
    const { stats } = await seeded()
    const [sudoku, tectonic] = await Promise.all([
      loadHomeStats(stats, alice, 'sudoku'),
      loadHomeStats(stats, alice, 'tectonic'),
    ])
    expect(tectonic.streak).toBe(sudoku.streak)
  })

  it('gives no win rate when Tectonic has no game', async () => {
    const { stats } = createMemoryStorage()
    await expect(loadHomeStats(stats, { includeScanned: false, owner: null }, 'tectonic')).resolves.toEqual({
      winRate: null,
      played: 0,
      streak: 0,
    })
  })
})
