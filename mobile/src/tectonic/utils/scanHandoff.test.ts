import { makeTectonicLayout, makeTectonicPuzzle } from '@sudoku/core'
import { correctedScan, keepCorrected, offeredScan, offerScan } from './scanHandoff'

it('keeps the offered scan until a new one comes, and drops the old correction', () => {
  const scan = { rows: 1, cols: 2, edges: [{ r: 0, c: 0, down: false, thick: false, confidence: 1 }], uncertain: [] }
  const puzzle = makeTectonicPuzzle(makeTectonicLayout(1, 2, [0, 0]), [0, 0])
  offerScan(scan)
  keepCorrected({ puzzle, entries: [0, 0] })
  expect(offeredScan()).toBe(scan)
  expect(correctedScan()?.puzzle).toBe(puzzle)
  offerScan(null)
  expect(offeredScan()).toBeNull()
  expect(correctedScan()).toBeNull()
})
