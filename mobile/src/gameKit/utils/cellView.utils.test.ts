import { cellTestIDs } from './cellView.utils'

describe('cellTestIDs', () => {
  it('keeps the Tectonic IDs', () => {
    expect(cellTestIDs('tectonic-cell')).toEqual({ note: 'tectonic-note', hatch: 'tectonic-conflict-hatch' })
  })

  it('keeps the Sudoku IDs', () => {
    expect(cellTestIDs('cell')).toEqual({ note: 'note', hatch: 'conflict-hatch' })
  })
})
