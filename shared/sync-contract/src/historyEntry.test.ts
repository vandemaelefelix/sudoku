import { describe, expect, it } from 'vitest'
import { historyEntrySchema } from './historyEntry'
import { historyEntrySchema as oldHistoryEntrySchema } from './oldContract.testfixture'
import { validEntry } from './testData'

function accepts(value: unknown): boolean {
  return historyEntrySchema.safeParse(value).success
}

const tectonic = () => validEntry({ game: 'tectonic', rows: 8, cols: 7 })

describe('historyEntrySchema', () => {
  it('accepts a won generated game', () => {
    expect(historyEntrySchema.parse(validEntry())).toEqual(validEntry())
  })

  it('accepts an abandoned scanned game without a seed', () => {
    expect(accepts(validEntry({ source: 'scanned', result: 'abandoned', seed: null }))).toBe(true)
  })

  it('accepts a soft-deleted entry', () => {
    expect(accepts(validEntry({ deletedAt: '2026-10-16T10:00:00.000Z' }))).toBe(true)
  })

  it.each(['easy', 'medium', 'hard', 'expert'])('accepts the level %s', (level) => {
    expect(accepts({ ...validEntry(), level })).toBe(true)
  })

  it.each(['won', 'lost', 'abandoned'])('accepts the result %s', (result) => {
    expect(accepts({ ...validEntry(), result })).toBe(true)
  })

  it.each([
    ['level', 'insane'],
    ['source', 'photo'],
    ['result', 'draw'],
  ])('refuses a wrong %s', (field, value) => {
    expect(accepts({ ...validEntry(), [field]: value })).toBe(false)
  })

  it.each(['seed', 'playedMs', 'mistakes', 'hintsUsed'])('refuses a negative %s', (field) => {
    expect(accepts({ ...validEntry(), [field]: -1 })).toBe(false)
  })

  it.each(['seed', 'playedMs', 'mistakes', 'hintsUsed'])('refuses a fraction in %s', (field) => {
    expect(accepts({ ...validEntry(), [field]: 1.5 })).toBe(false)
  })

  it('accepts the largest seed', () => {
    expect(accepts(validEntry({ seed: 0xffffffff }))).toBe(true)
  })

  it('refuses a seed above 32 bits', () => {
    expect(accepts(validEntry({ seed: 0x100000000 }))).toBe(false)
  })

  it.each([
    ['a date only', '2026-10-15'],
    ['no decimals', '2026-10-15T09:12:34Z'],
    ['two decimals', '2026-10-15T09:12:34.56Z'],
    ['an offset', '2026-10-15T11:12:34.567+02:00'],
    ['no zone', '2026-10-15T09:12:34.567'],
    ['text', 'yesterday'],
  ])('refuses a time with %s', (_name, time) => {
    for (const field of ['finishedAt', 'createdAt', 'updatedAt', 'deletedAt']) {
      expect(accepts({ ...validEntry(), [field]: time })).toBe(false)
    }
  })

  it('refuses schema version 2', () => {
    expect(accepts({ ...validEntry(), schemaVersion: 2 })).toBe(false)
  })

  it('refuses an entry without a schema version', () => {
    const { schemaVersion: _schemaVersion, ...entry } = validEntry()
    expect(accepts(entry)).toBe(false)
  })

  it('refuses an id that is not a UUID', () => {
    expect(accepts(validEntry({ id: 'game-1' }))).toBe(false)
  })

  it('refuses an entry without deletedAt', () => {
    const { deletedAt: _deletedAt, ...entry } = validEntry()
    expect(accepts(entry)).toBe(false)
  })

  it('strips an unknown key', () => {
    expect(historyEntrySchema.parse({ ...validEntry(), syncedAt: 'x' })).toEqual(validEntry())
  })

  describe('game, rows and cols', () => {
    it('accepts a Tectonic entry', () => {
      expect(historyEntrySchema.parse(tectonic())).toEqual(tectonic())
    })

    it('reads an entry without game, rows and cols as a 9 by 9 Sudoku', () => {
      const { game: _game, rows: _rows, cols: _cols, ...old } = validEntry()
      expect(historyEntrySchema.parse(old)).toEqual(validEntry())
    })

    it.each([
      ['rows', 8],
      ['cols', 7],
    ])('refuses a Sudoku entry with %s of %s', (field, value) => {
      expect(accepts({ ...validEntry(), [field]: value })).toBe(false)
    })

    it.each([
      ['game', 'chess'],
      ['rows', 0],
      ['cols', 0],
      ['rows', 33],
      ['cols', 4.5],
      ['rows', null],
    ])('refuses %s of %s', (field, value) => {
      expect(accepts({ ...validEntry(), [field]: value })).toBe(false)
    })

    // The stripping risk: an API that still has the old contract drops the three keys without an error, so a
    // Tectonic entry would come back as a 9 by 9 Sudoku. The API goes out before the app (the guardrail).
    it('loses game, rows and cols in the old contract', () => {
      const stripped = oldHistoryEntrySchema.parse(tectonic())
      expect(stripped).not.toHaveProperty('game')
      expect(stripped).not.toHaveProperty('rows')
      expect(stripped).not.toHaveProperty('cols')
      const { game: _game, rows: _rows, cols: _cols, maxRegionSize: _max, ...kept } = tectonic()
      expect(stripped).toEqual(kept)
      expect(historyEntrySchema.parse(stripped)).toEqual(validEntry())
    })
  })

  describe('maxRegionSize', () => {
    it('accepts a Tectonic entry with a maxRegionSize from 4 to 9', () => {
      for (const maxRegionSize of [4, 5, 6, 9]) {
        const entry = { ...tectonic(), maxRegionSize }
        expect(historyEntrySchema.parse(entry)).toEqual(entry)
      }
    })

    it('defaults an entry without maxRegionSize to null', () => {
      const { maxRegionSize: _max, ...old } = tectonic()
      expect(historyEntrySchema.parse(old)).toMatchObject({ maxRegionSize: null })
    })

    it('refuses a maxRegionSize outside 4 to 9 or on Sudoku', () => {
      expect(accepts({ ...tectonic(), maxRegionSize: 3 })).toBe(false)
      expect(accepts({ ...tectonic(), maxRegionSize: 10 })).toBe(false)
      expect(accepts({ ...tectonic(), maxRegionSize: 5.5 })).toBe(false)
      expect(accepts({ ...validEntry(), maxRegionSize: 5 })).toBe(false)
    })
  })
})
