import { cellDigitMetrics, cellNoteMetrics, fittedDigitSize } from './typography'

describe('cell typography metrics', () => {
  it('scales digit size with cell size and caps at maxSize', () => {
    expect(fittedDigitSize(34, 28)).toBe(19)
    expect(fittedDigitSize(60, 28)).toBe(28)
    expect(fittedDigitSize(60, 27)).toBe(27)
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
