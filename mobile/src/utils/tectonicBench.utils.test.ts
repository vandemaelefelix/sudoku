import { countFixedPuzzles, summarise } from './tectonicBench.utils'

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, text: string) =>
    require('node:crypto').createHash(algorithm).update(text).digest('hex'),
}))

describe('summarise', () => {
  it('gives the median, p95 and slowest of 12 times', () => {
    const times = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    expect(summarise(times, 10)).toEqual({ hits: 10, median: 6, p95: 12, slowest: 12 })
  })
})

describe('countFixedPuzzles', () => {
  it('counts every request of hashes.json on the same Rust code', async () => {
    expect(await countFixedPuzzles()).toBe(20)
  }, 30_000)
})
