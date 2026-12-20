import { clearOfferedScan, offeredScan, offerScan } from './scanHandoff'

const scan = { rows: 1, cols: 2, edges: [{ r: 0, c: 0, down: false, thick: false, confidence: 1 }], uncertain: [] }

it('keeps the offered scan until the route clears it', () => {
  offerScan(scan)
  expect(offeredScan()).toBe(scan)
  clearOfferedScan()
  expect(offeredScan()).toBeNull()
})
