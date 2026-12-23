import { CUSTOM_TECTONIC_DEFAULT, CUSTOM_TECTONIC_SETTING } from './customTectonicSetting.utils'

describe('CUSTOM_TECTONIC_SETTING', () => {
  it('defaults to 8 x 7, maximum region size 5, medium', () => {
    expect(CUSTOM_TECTONIC_SETTING.parse(null)).toEqual(CUSTOM_TECTONIC_DEFAULT)
    expect(CUSTOM_TECTONIC_DEFAULT).toEqual({ rows: 8, cols: 7, maxRegionSize: 5, level: 'medium' })
  })

  it('round-trips valid settings', () => {
    const value = { rows: 25, cols: 2, maxRegionSize: 9, level: 'expert' as const }
    expect(CUSTOM_TECTONIC_SETTING.parse(CUSTOM_TECTONIC_SETTING.serialize(value))).toEqual(value)
  })

  it.each([
    'not json',
    '{}',
    'null',
    JSON.stringify({ rows: 1, cols: 7, maxRegionSize: 5, level: 'easy' }),
    JSON.stringify({ rows: 26, cols: 7, maxRegionSize: 5, level: 'easy' }),
    JSON.stringify({ rows: 8, cols: 1, maxRegionSize: 5, level: 'easy' }),
    JSON.stringify({ rows: 8, cols: 26, maxRegionSize: 5, level: 'easy' }),
    JSON.stringify({ rows: 8, cols: 7, maxRegionSize: 3, level: 'easy' }),
    JSON.stringify({ rows: 8, cols: 7, maxRegionSize: 10, level: 'easy' }),
    JSON.stringify({ rows: 8, cols: 7, maxRegionSize: 5.5, level: 'easy' }),
    JSON.stringify({ rows: 8, cols: 7, maxRegionSize: 5, level: 'impossible' }),
  ])('falls back to default for invalid value: %s', (raw) => {
    expect(CUSTOM_TECTONIC_SETTING.parse(raw)).toEqual(CUSTOM_TECTONIC_DEFAULT)
  })
})
