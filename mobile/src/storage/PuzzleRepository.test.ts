import { withPeek } from './PuzzleRepository'
import { movedGame, tectonicGame, nearlyWon, wonGame } from './contract/fixtures.testkit'

function failingStore(failing: { save: boolean; discard: boolean }) {
  return {
    insert: jest.fn().mockResolvedValue(undefined),
    current: jest.fn().mockResolvedValue(null),
    save: jest.fn(() => (failing.save ? Promise.reject(new Error('disk full')) : Promise.resolve())),
    discard: jest.fn(() => (failing.discard ? Promise.reject(new Error('disk full')) : Promise.resolve())),
  }
}

async function startBoth(failing: { save: boolean; discard: boolean }) {
  let n = 0
  const repository = withPeek(failingStore(failing), () => `id-${++n}`)
  const sudoku = await repository.start({
    gameType: 'sudoku',
    level: 'easy',
    source: 'generated',
    game: movedGame(),
    owner: null,
  })
  const tectonic = await repository.start({
    gameType: 'tectonic',
    level: 'easy',
    source: 'generated',
    game: tectonicGame(),
    owner: null,
  })
  return { repository, sudoku, tectonic }
}

describe('withPeek', () => {
  it('makes peek unknown for that game type when a save is rejected', async () => {
    const { repository, sudoku, tectonic } = await startBoth({ save: true, discard: false })
    await expect(repository.save(sudoku.id, nearlyWon(), null)).rejects.toThrow('disk full')
    expect(repository.peek('sudoku')).toBeUndefined()
    expect(repository.peek('tectonic')).toEqual(tectonic)
  })

  it('makes peek unknown when the save of a finished game is rejected', async () => {
    const { repository, sudoku } = await startBoth({ save: true, discard: false })
    await expect(repository.save(sudoku.id, wonGame(50_000), null)).rejects.toThrow('disk full')
    expect(repository.peek('sudoku')).toBeUndefined()
  })

  it('makes peek unknown for that game type when a discard is rejected', async () => {
    const { repository, sudoku, tectonic } = await startBoth({ save: false, discard: true })
    await expect(repository.discard(sudoku.id)).rejects.toThrow('disk full')
    expect(repository.peek('sudoku')).toBeUndefined()
    expect(repository.peek('tectonic')).toEqual(tectonic)
  })
})
