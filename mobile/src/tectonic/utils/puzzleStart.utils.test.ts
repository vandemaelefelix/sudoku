import { generateTectonic } from '@sudoku/core'
import { createMemoryStorage } from '@/storage'
import { createTectonicStart } from './puzzleStart.utils'

const size = { rows: 5, cols: 4 }

function setup() {
  const { puzzles } = createMemoryStorage()
  return { puzzles, start: createTectonicStart({ puzzles, owner: null, random: () => 0.000007 }) }
}

it('starts a generated game of the size and records it as the live Tectonic game', async () => {
  const { puzzles, start } = setup()
  const opened = jest.fn()
  const started = await start.newGame(size, 'easy', opened)
  expect(opened).toHaveBeenCalledTimes(1)
  expect(started).toMatchObject({ source: 'generated', seed: 7, game: { playedMs: 0, hintsUsed: 0 } })
  expect(started?.game.layout).toMatchObject(size)
  expect(started?.game.givens).toEqual(generateTectonic(7, 5, 4, 'easy').givens)
  expect(await puzzles.current('tectonic')).toMatchObject({ id: started?.id })
  expect(await puzzles.current('sudoku')).toBeNull()
})

it('gives null while another start runs', async () => {
  const { start } = setup()
  const [first, second] = await Promise.all([start.newGame(size, 'easy'), start.newGame(size, 'easy')])
  expect(first).not.toBeNull()
  expect(second).toBeNull()
})

it('starts the same puzzle again from its first state', async () => {
  const { start } = setup()
  const first = await start.newGame(size, 'easy')
  const again = await start.retry({ ...first!, game: { ...first!.game, mistakes: 2, playedMs: 9000 } })
  expect(again?.id).not.toBe(first?.id)
  expect(again?.seed).toBe(first?.seed)
  expect(again?.game).toMatchObject({ mistakes: 0, playedMs: 0, givens: first?.game.givens })
})

it('starts a new puzzle of the same size', async () => {
  const { start } = setup()
  const first = await start.newGame(size, 'easy')
  const next = await start.newPuzzle(first!)
  expect(next?.game.layout).toMatchObject(size)
})
