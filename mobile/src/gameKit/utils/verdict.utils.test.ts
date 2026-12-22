import { markedCells } from './verdict.utils'

describe('markedCells', () => {
  it('marks the wrong entries', () => {
    expect([...markedCells({ status: 'wrong', hints: { 4: 7, 9: 2 } })]).toEqual([4, 9])
  })

  it('marks the cells that clash', () => {
    expect([...markedCells({ status: 'clash', cells: [1, 2] })]).toEqual([1, 2])
  })

  it('marks nothing for a solved grid or without a verdict', () => {
    expect(markedCells({ status: 'solved' }).size).toBe(0)
    expect(markedCells(null).size).toBe(0)
  })
})
