import { layoutFromRegions } from './layout'

/** A 3 x 3 grid with a region of 5 cells and a region of 4 cells. */
export const smallLayout = () =>
  layoutFromRegions(3, 3, [
    [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
    ],
    [
      [1, 2],
      [2, 2],
      [2, 1],
      [2, 0],
    ],
  ])

export const SMALL_SOLUTION = [1, 4, 3, 2, 5, 2, 3, 1, 4]

export const SMALL_GIVENS = [1, 4, 3, 0, 5, 0, 3, 0, 4]
