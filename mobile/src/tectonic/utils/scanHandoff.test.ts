import { makeTectonicLayout, makeTectonicPuzzle } from '@sudoku/core'
import { clearOfferedScan, correctedScan, keepCorrected, offeredScan, offerScan } from './scanHandoff'

it('keeps the offered scan until a new one comes, and drops the old correction', () => {
  const scan = { rows: 1, cols: 2, edges: [{ r: 0, c: 0, down: false, thick: false, confidence: 1 }], uncertain: [] }
  const puzzle = makeTectonicPuzzle(makeTectonicLayout(1, 2, [0, 0]), [0, 0])
  offerScan(scan)
  expect(offeredScan()).toBe(scan)
  keepCorrected({ puzzle, entries: [0, 0] })
  expect(correctedScan()?.puzzle).toBe(puzzle)
  offerScan(null)
  expect(correctedScan()).toBeNull()
})

it('drops the offered scan when the player keeps the result or leaves', () => {
  const scan = { rows: 1, cols: 2, edges: [{ r: 0, c: 0, down: false, thick: false, confidence: 1 }], uncertain: [] }
  const puzzle = makeTectonicPuzzle(makeTectonicLayout(1, 2, [0, 0]), [0, 0])
  offerScan(scan)
  keepCorrected({ puzzle, entries: [0, 0] })
  expect(offeredScan()).toBeNull()
  offerScan(scan)
  clearOfferedScan()
  expect(offeredScan()).toBeNull()
})
