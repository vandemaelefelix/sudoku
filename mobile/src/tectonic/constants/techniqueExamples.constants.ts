import type { TectonicStep, TectonicTechniqueId } from '@sudoku/core'

/**
 * The example of one Learn page: a small grid, the digits on it (0 is empty) and the step of the technique.
 * regionOf holds the region id of each cell, row by row. A test checks that the finder of the technique gives the step.
 */
export type TechniqueExampleData = {
  rows: number
  cols: number
  regionOf: readonly number[]
  board: readonly number[]
  step: TectonicStep
}

export const TECHNIQUE_EXAMPLES: Readonly<Record<TectonicTechniqueId, TechniqueExampleData>> = {
  nakedSingle: {
    rows: 3,
    cols: 3,
    regionOf: [0, 0, 1, 0, 1, 1, 0, 1, 1],
    board: [2, 4, 0, 3, 5, 2, 1, 4, 1],
    step: {
      technique: 'nakedSingle',
      placements: [{ cell: 2, digit: 3 }],
      eliminations: [],
      pattern: [2],
      digits: [3],
    },
  },
  hiddenSingle: {
    rows: 3,
    cols: 3,
    regionOf: [0, 1, 2, 0, 1, 1, 0, 1, 1],
    board: [0, 0, 1, 0, 5, 0, 3, 0, 3],
    step: {
      technique: 'hiddenSingle',
      placements: [{ cell: 7, digit: 1 }],
      eliminations: [],
      region: 1,
      pattern: [7],
      digits: [1],
    },
  },
  sharedNeighbour: {
    rows: 3,
    cols: 3,
    regionOf: [0, 0, 0, 0, 1, 1, 1, 1, 1],
    board: [0, 0, 2, 1, 0, 0, 2, 4, 1],
    step: {
      technique: 'sharedNeighbour',
      placements: [],
      eliminations: [{ cell: 4, digit: 3 }],
      region: 0,
      pattern: [0, 1],
      digits: [3],
    },
  },
  nakedSubset: {
    rows: 3,
    cols: 4,
    regionOf: [0, 0, 1, 1, 0, 2, 2, 1, 2, 2, 2, 1],
    board: [3, 1, 3, 0, 2, 0, 5, 0, 0, 3, 0, 4],
    step: {
      technique: 'nakedSubset',
      placements: [],
      eliminations: [{ cell: 10, digit: 1 }],
      region: 2,
      pattern: [5, 8],
      digits: [1, 4],
    },
  },
  hiddenSubset: {
    rows: 3,
    cols: 4,
    regionOf: [0, 0, 1, 1, 0, 2, 2, 1, 2, 2, 2, 1],
    board: [3, 1, 3, 0, 2, 0, 5, 0, 0, 3, 0, 4],
    step: {
      technique: 'hiddenSubset',
      placements: [],
      eliminations: [{ cell: 8, digit: 4 }],
      region: 2,
      pattern: [8, 10],
      digits: [1, 2],
    },
  },
  trialAndError: {
    rows: 4,
    cols: 3,
    regionOf: [0, 1, 1, 0, 1, 1, 0, 1, 2, 0, 2, 2],
    board: [1, 0, 1, 0, 0, 0, 3, 5, 0, 0, 0, 3],
    step: {
      technique: 'trialAndError',
      placements: [],
      eliminations: [{ cell: 3, digit: 4 }],
      pattern: [3],
      digits: [4],
    },
  },
}
