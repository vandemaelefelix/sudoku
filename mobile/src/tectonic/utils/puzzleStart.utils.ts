import {
  createTectonicGame,
  generateTectonic,
  type GameType,
  type Level,
  type Random,
  type TectonicSession,
} from '@sudoku/core'
import { createStartRunner } from '@/gameKit/utils/puzzleStart.utils'
import type { PuzzleRepository, TectonicProgress } from '@/storage'
import { SEED_COUNT } from '@/tectonic/constants/start.constants'
import type { TectonicScannedStart } from '@/tectonic/utils/play.utils'

type PuzzleStartDeps = {
  puzzles: PuzzleRepository
  /** The Clerk user ID at the start, or null when signed out. A replaced game, when abandoned, gets it (ADR-028). */
  owner: string | null
  /** The question before a new game ends the game in progress. It resolves true for New game. */
  confirmReplace(game: GameType): Promise<boolean>
  random?: Random
}

export type GridSize = { rows: number; cols: number }

/**
 * Each start gives the new game in progress, or null. null means that the player cancelled, that another start runs or that the start failed.
 * A failure writes a warning, so a caller shows no error and keeps its screen.
 * opened runs when the repository knows the new game and the write still runs. A caller navigates there.
 */
export type TectonicStart = {
  /** A generated puzzle of the size and level. Asks first when a Tectonic game is in progress. */
  newGame(size: GridSize, level: Level, opened?: () => void): Promise<TectonicProgress | null>
  /** A checked scan, at the level of its grade. Asks first when a Tectonic game is in progress. */
  playScan(scan: TectonicScannedStart, opened?: () => void): Promise<TectonicProgress | null>
  /** A generated puzzle of the size and level of a game that is over. */
  newPuzzle(from: TectonicProgress): Promise<TectonicProgress | null>
  /** The puzzle of a game that is over, from its first state. It is a new game in progress with a new id and the same seed. */
  retry(from: TectonicProgress): Promise<TectonicProgress | null>
}

/** A game of its layout, givens and solution, with no time and no hints used. */
function freshSession(game: Pick<TectonicSession, 'layout' | 'givens' | 'solution'>): TectonicSession {
  return { ...createTectonicGame(game), playedMs: 0, hintsUsed: 0 }
}

/** The one way to start a Tectonic game. One start runs at a time, because start() discards the game before it. */
export function createTectonicStart({
  puzzles,
  owner,
  confirmReplace,
  random = Math.random,
}: PuzzleStartDeps): TectonicStart {
  const run = createStartRunner({ puzzles, gameType: 'tectonic', confirmReplace })

  const startWith = (
    make: () => Omit<TectonicProgress, 'id'>,
    options: { ask: boolean; opened?: (() => void) | undefined },
  ) => run(() => puzzles.start({ gameType: 'tectonic', ...make(), owner }), options)

  const generated =
    ({ rows, cols }: GridSize, requested: Level) =>
    () => {
      const seed = Math.floor(random() * SEED_COUNT)
      const made = generateTectonic(seed, rows, cols, requested)
      return { level: made.level, source: 'generated' as const, seed, game: freshSession(made) }
    }

  return {
    newGame: (size, level, opened) => startWith(generated(size, level), { ask: true, opened }),
    playScan: ({ puzzle, solution, entries, level }, opened) =>
      startWith(
        () => ({
          level,
          source: 'scanned',
          seed: null,
          game: { ...freshSession({ layout: puzzle.layout, givens: puzzle.givens, solution }), entries },
        }),
        { ask: true, opened },
      ),
    newPuzzle: ({ level, game }) => startWith(generated(game.layout, level), { ask: false }),
    retry: ({ level, source, seed, game }) =>
      startWith(() => ({ level, source, seed, game: freshSession(game) }), { ask: false }),
  }
}
