import { tectonicValueAt, type TectonicGame } from '@sudoku/core'

/** The regions where every cell holds its solution digit, given or entered. Each region is a number from 0. */
export function completeRegions(game: TectonicGame): number[] {
  return game.layout.regions.flatMap((cells, region) =>
    cells.every((cell) => tectonicValueAt(game, cell) === game.solution[cell]) ? [region] : [],
  )
}

/** The regions that are complete in next but not in previous. */
export function newlyCompleteRegions(previous: TectonicGame, next: TectonicGame): number[] {
  const before = new Set(completeRegions(previous))
  return completeRegions(next).filter((region) => !before.has(region))
}
