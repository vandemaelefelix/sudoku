import { makeTectonicPuzzle } from '@sudoku/core'
import { sampleTectonic } from '@modules/tectonic-generator/wasm.testkit'
import { holdGeneration } from '@modules/tectonic-generator/hold.testkit'
import { native } from '@modules/tectonic-generator/native'
import { createMemoryStorage } from '@/storage'
import { SEED_COUNT } from '@/tectonic/constants/start.constants'
import { createTectonicStart } from './puzzleStart.utils'

const size = { rows: 5, cols: 4 }

/** Lets every pending promise step run, up to the held generation. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

function setup(answer = true) {
  const { puzzles } = createMemoryStorage()
  const confirmReplace = jest.fn().mockResolvedValue(answer)
  return {
    puzzles,
    confirmReplace,
    start: createTectonicStart({ puzzles, owner: null, confirmReplace, random: () => 0.000007 }),
  }
}

it('asks nothing when no Tectonic game is in progress', async () => {
  const { start, confirmReplace } = setup()
  await start.newGame(size, 'easy')
  expect(confirmReplace).not.toHaveBeenCalled()
})

it('asks before it replaces the live game, and a yes starts the new game', async () => {
  const { start, puzzles, confirmReplace } = setup()
  const first = await start.newGame(size, 'easy')
  const second = await start.newGame(size, 'medium')
  expect(confirmReplace).toHaveBeenCalledWith('tectonic')
  expect(second).not.toBeNull()
  expect(second?.id).not.toBe(first?.id)
  expect((await puzzles.current('tectonic'))?.id).toBe(second?.id)
})

it('keeps the live game and gives null when the player cancels', async () => {
  const { start, puzzles } = setup(false)
  const first = await start.newGame(size, 'easy')
  const opened = jest.fn()
  expect(await start.newGame(size, 'medium', opened)).toBeNull()
  expect(opened).not.toHaveBeenCalled()
  expect((await puzzles.current('tectonic'))?.id).toBe(first?.id)
})

// A 2 x 2 grid needs no Expert technique, so every seed misses the level (TF-35).
it.each([1, 2, 7])('stores the real level of a level miss, seed %d', async (seed) => {
  const { puzzles } = createMemoryStorage()
  const random = () => seed / SEED_COUNT
  const start = createTectonicStart({ puzzles, owner: null, confirmReplace: jest.fn(), random })
  const started = await start.newGame({ rows: 2, cols: 2 }, 'expert', undefined, { maxRegionSize: 4 })
  expect(started).toMatchObject({ seed, level: 'easy' })
  expect((await puzzles.current('tectonic'))?.level).toBe('easy')
})

it('asks nothing for a new puzzle or a retry', async () => {
  const { start, confirmReplace } = setup()
  const first = await start.newGame(size, 'easy')
  await start.newPuzzle(first!)
  await start.retry(first!)
  expect(confirmReplace).not.toHaveBeenCalled()
})

it('starts a generated game of the size and records it as the live Tectonic game', async () => {
  const { puzzles, start } = setup()
  const opened = jest.fn()
  const started = await start.newGame(size, 'easy', opened)
  expect(opened).toHaveBeenCalledTimes(1)
  expect(started).toMatchObject({ source: 'generated', seed: 7, game: { playedMs: 0, hintsUsed: 0 } })
  expect(started?.game.layout).toMatchObject(size)
  expect(started?.game.givens).toEqual(sampleTectonic(7, 5, 4, 'easy').givens)
  expect(await puzzles.current('tectonic')).toMatchObject({ id: started?.id })
  expect(await puzzles.current('sudoku')).toBeNull()
})

it('opens the game only after generation resolves, and refuses a second start until then', async () => {
  const { start, puzzles } = setup()
  const release = holdGeneration()
  const opened = jest.fn()
  const starting = start.newGame(size, 'easy', opened)
  await settle()
  expect(opened).not.toHaveBeenCalled()
  expect(await puzzles.current('tectonic')).toBeNull()
  expect(await start.newGame(size, 'easy')).toBeNull()
  release()
  expect(await starting).not.toBeNull()
  expect(opened).toHaveBeenCalledTimes(1)
})

it('gives the error to onFailed and opens nothing when generation rejects', async () => {
  const { start, puzzles } = setup()
  const error = new Error('the native module failed')
  jest.mocked(native.generate).mockRejectedValueOnce(error)
  const opened = jest.fn()
  const onFailed = jest.fn()
  expect(await start.newGame(size, 'easy', opened, { onFailed })).toBeNull()
  expect(opened).not.toHaveBeenCalled()
  expect(onFailed).toHaveBeenCalledWith(error)
  expect(await puzzles.current('tectonic')).toBeNull()
})

it('runs the overlay hooks of a new puzzle', async () => {
  const { start } = setup()
  const first = await start.newGame(size, 'easy')
  const beforeGenerate = jest.fn().mockResolvedValue(undefined)
  const onFailed = jest.fn()
  await start.newPuzzle(first!, { beforeGenerate, onFailed })
  expect(beforeGenerate).toHaveBeenCalledTimes(1)
  jest.mocked(native.generate).mockRejectedValueOnce(new Error('the native module failed'))
  expect(await start.newPuzzle(first!, { beforeGenerate, onFailed })).toBeNull()
  expect(onFailed).toHaveBeenCalledTimes(1)
})

it('gives null while another start runs', async () => {
  const { start } = setup()
  const [first, second] = await Promise.all([start.newGame(size, 'easy'), start.newGame(size, 'easy')])
  expect(first).not.toBeNull()
  expect(second).toBeNull()
})

it('starts the same puzzle again from its first state, keeping maxRegionSize', async () => {
  const { start } = setup()
  const first = await start.newGame(size, 'easy', undefined, { maxRegionSize: 4 })
  expect(first?.game.maxRegionSize).toBe(4)
  const again = await start.retry({ ...first!, game: { ...first!.game, mistakes: 2, playedMs: 9000 } })
  expect(again?.id).not.toBe(first?.id)
  expect(again?.seed).toBe(first?.seed)
  expect(again?.game).toMatchObject({ mistakes: 0, playedMs: 0, maxRegionSize: 4, givens: first?.game.givens })
})

it('calls onFailed and skips opened when generation throws', async () => {
  const { start, puzzles } = setup()
  const opened = jest.fn()
  const onFailed = jest.fn()
  const result = await start.newGame(size, 'easy', opened, { maxRegionSize: 3, onFailed })
  expect(result).toBeNull()
  expect(opened).not.toHaveBeenCalled()
  expect(onFailed).toHaveBeenCalledTimes(1)
  expect(await puzzles.current('tectonic')).toBeNull()
})

it('starts a new puzzle of the same size', async () => {
  const { start } = setup()
  const first = await start.newGame(size, 'easy')
  const next = await start.newPuzzle(first!)
  expect(next?.game.layout).toMatchObject(size)
})

it('gives a new puzzle of a large grid with maximum region size 4 a size of 5', async () => {
  const { start } = setup()
  const first = await start.newGame({ rows: 9, cols: 8 }, 'easy')
  const saved = { ...first!, game: { ...first!.game, maxRegionSize: 4 } }
  const next = await start.newPuzzle(saved)
  expect(next?.game.maxRegionSize).toBe(5)
})

describe('playScan', () => {
  const made = sampleTectonic(1, 5, 4, 'medium')
  const scan = {
    puzzle: makeTectonicPuzzle(made.layout, made.givens),
    solution: made.solution,
    entries: made.givens.map((_x, cell) => (cell === made.givens.indexOf(0) ? made.solution[cell]! : 0)),
    level: made.level,
  }

  it('starts the scan at its level and size, as a scanned game with no seed', async () => {
    const { start, puzzles } = setup()
    const opened = jest.fn()
    const started = await start.playScan(scan, opened)
    expect(opened).toHaveBeenCalledTimes(1)
    expect(started).toMatchObject({ level: made.level, source: 'scanned', seed: null })
    expect(started?.game.layout).toEqual(made.layout)
    expect(started?.game.givens).toEqual(made.givens)
    expect(started?.game.entries).toEqual(scan.entries)
    expect((await puzzles.current('tectonic'))?.source).toBe('scanned')
  })

  it('asks before it replaces the live game, and keeps it when the player cancels', async () => {
    const { start, puzzles, confirmReplace } = setup(false)
    const live = await start.newGame(size, 'easy')
    expect(await start.playScan(scan)).toBeNull()
    expect(confirmReplace).toHaveBeenCalledWith('tectonic')
    expect((await puzzles.current('tectonic'))?.id).toBe(live?.id)
  })

  it('replaces the live game when the player agrees', async () => {
    const { start, puzzles } = setup()
    await start.newGame(size, 'easy')
    const started = await start.playScan(scan)
    expect((await puzzles.current('tectonic'))?.id).toBe(started?.id)
  })
})
