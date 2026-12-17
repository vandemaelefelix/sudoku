import { SUDOKU, type GridSize } from '@/storage/storage.types'
import type { GameStorage } from '@/storage/gameStorage.types'
import {
  ALICE,
  GENERATED,
  type StorageOpener,
  WITH_SCANNED,
  clocked,
  finishGame,
  lostGame,
  movedGame,
  newGame,
  remote,
  sending,
  testDeps,
  uuid,
  wonGame,
} from './fixtures.testkit'

async function seedBoth(open: StorageOpener) {
  const { storage: clockedStorage, setNow } = await clocked(open)
  setNow('2026-10-12T20:00:00.000Z')
  await clockedStorage.history.applySyncPage(
    sending(ALICE, [
      remote(1, { playedMs: 90_000, finishedAt: '2026-10-10T09:00:00.000Z' }),
      remote(2, { game: 'tectonic', playedMs: 40_000, finishedAt: '2026-10-11T09:00:00.000Z' }),
      remote(3, { game: 'tectonic', playedMs: 50_000, finishedAt: '2026-10-12T09:00:00.000Z' }),
    ]),
  )
  return clockedStorage
}

export function describeClear(open: StorageOpener): void {
  describe('clear', () => {
    let storage: GameStorage

    beforeEach(async () => {
      storage = await open(testDeps())
    })

    it('removes every history entry from the list, the best times and the stats', async () => {
      await finishGame(storage, 'easy', wonGame(60_000))
      await finishGame(storage, 'hard', lostGame(20_000))
      await storage.history.clear(null, 'all')
      await expect(storage.history.list(null)).resolves.toEqual([])
      await expect(storage.history.bestTimes(SUDOKU, null)).resolves.toEqual({})
      await expect(storage.stats.summary(SUDOKU, null, WITH_SCANNED)).resolves.toMatchObject({
        played: 0,
        abandoned: 0,
      })
      await expect(storage.stats.streak('UTC', WITH_SCANNED)).resolves.toMatchObject({ current: 0, longest: 0 })
    })

    it('keeps the game in progress', async () => {
      const started = await storage.puzzles.start({
        gameType: 'sudoku',
        level: 'easy',
        source: 'generated',
        game: newGame(),
        owner: null,
      })
      await storage.puzzles.save(started.id, movedGame(), null)
      await storage.history.clear(null, 'all')
      await expect(storage.puzzles.current('sudoku')).resolves.toMatchObject({ id: started.id })
    })

    it('counts the games that finish afterwards', async () => {
      await finishGame(storage, 'easy', wonGame(60_000))
      await storage.history.clear(null, 'all')
      await finishGame(storage, 'easy', wonGame(30_000))
      await expect(storage.stats.summary(SUDOKU, 'easy', GENERATED)).resolves.toMatchObject({
        played: 1,
        bestMs: 30_000,
      })
    })
  })

  describe('one game', () => {
    const BIG: GridSize = { rows: 8, cols: 7 }
    const TECTONIC = { game: 'tectonic', size: BIG } as const

    it('removes only the entries of Tectonic and keeps Sudoku', async () => {
      const seeded = await seedBoth(open)
      await seeded.history.clear(ALICE, 'tectonic')
      await expect(seeded.history.list(ALICE)).resolves.toMatchObject([{ id: uuid(901) }])
      await expect(seeded.history.bestTimes(TECTONIC, ALICE)).resolves.toEqual({})
      await expect(seeded.history.bestTimes(SUDOKU, ALICE)).resolves.toEqual({ easy: 90_000 })
    })

    it('removes only the entries of Sudoku and keeps Tectonic', async () => {
      const seeded = await seedBoth(open)
      await seeded.history.clear(ALICE, 'sudoku')
      await expect(seeded.history.list(ALICE)).resolves.toHaveLength(2)
      await expect(seeded.history.bestTimes(SUDOKU, ALICE)).resolves.toEqual({})
      await expect(seeded.history.bestTimes(TECTONIC, ALICE)).resolves.toEqual({ easy: 40_000 })
    })

    it('puts only the removed game on the waiting list, as soft deletes', async () => {
      const seeded = await seedBoth(open)
      await seeded.history.clear(ALICE, 'tectonic')
      const batch = await seeded.history.nextBatch(ALICE)
      expect(batch.map((record) => record.id).sort()).toEqual([uuid(902), uuid(903)])
      expect(batch.every((record) => record.game === 'tectonic' && record.deletedAt !== null)).toBe(true)
    })

    it('lets the streak keep only the days of the other game', async () => {
      const seeded = await seedBoth(open)
      await seeded.history.clear(ALICE, 'tectonic')
      await expect(seeded.stats.streak('UTC', { includeScanned: true, owner: ALICE })).resolves.toMatchObject({
        current: 0,
        longest: 1,
      })
    })

    it('removes both games for all', async () => {
      const seeded = await seedBoth(open)
      await seeded.history.clear(ALICE, 'all')
      await expect(seeded.history.list(ALICE)).resolves.toEqual([])
      await expect(seeded.history.nextBatch(ALICE)).resolves.toHaveLength(3)
    })
  })
}
