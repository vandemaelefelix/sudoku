import { cellDigitMetrics, cellNoteMetrics, fittedDigitSize, fittedNoteSize, roleFont } from './typography'
import { cobalt } from '@/theme/themes/cobalt'

describe('roleFont', () => {
  it('gives the family and the weight of a role without a shadow', () => {
    expect(roleFont(cobalt.type.given)).toEqual({
      fontFamily: cobalt.type.given.family,
      fontWeight: cobalt.type.given.weight,
    })
  })

  it('adds the text shadow of a role that has one', () => {
    const shadow = { color: cobalt.colors.shadow, offset: { width: 0, height: 1 }, radius: 2 }
    expect(roleFont({ ...cobalt.type.given, textShadow: shadow })).toMatchObject({
      textShadowColor: cobalt.colors.shadow,
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 2,
    })
  })
})

describe('cell typography metrics', () => {
  it('scales digit and note sizes with cell size and caps at maxSize', () => {
    expect(fittedDigitSize(34, 28)).toBe(19)
    expect(fittedDigitSize(60, 28)).toBe(28)
    expect(fittedDigitSize(60, 27)).toBe(27)
    expect(fittedNoteSize(35, 11)).toBe(9)
    expect(fittedNoteSize(60, 11)).toBe(11)
  })

  it('sets Android-safe lineHeight, padding and centering on digits', () => {
    expect(cellDigitMetrics(20)).toEqual({
      fontSize: 20,
      lineHeight: 24,
      includeFontPadding: false,
      textAlignVertical: 'center',
      textAlign: 'center',
      paddingHorizontal: 2,
    })
  })

  it('sets Android-safe lineHeight and centering on notes', () => {
    expect(cellNoteMetrics(11)).toEqual({
      fontSize: 11,
      lineHeight: 13,
      includeFontPadding: false,
      textAlignVertical: 'center',
      textAlign: 'center',
    })
  })
})
