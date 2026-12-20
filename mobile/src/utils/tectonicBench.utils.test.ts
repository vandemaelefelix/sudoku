import { summarise } from './tectonicBench.utils'

describe('summarise', () => {
  it('gives the median, p95 and slowest of 12 times', () => {
    const times = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    expect(summarise(times, 10)).toEqual({ hits: 10, median: 6, p95: 12, slowest: 12 })
  })
})
