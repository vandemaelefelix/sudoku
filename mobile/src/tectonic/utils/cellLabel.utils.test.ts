import { createAppIntl } from '@/i18n/utils/intl.utils'
import { sampleSession } from '@/tectonic/sample.testkit'
import { cellLabel } from './cellLabel.utils'

const { layout } = sampleSession()
const en = createAppIntl('en')
const nl = createAppIntl('nl')
const view = { digit: 0, digitStyle: 'entry', notes: '' } as const

// Cell 7 is in row 2, column 4. The label counts regions from 1.
const place = (size: number, region = layout.regionOf[7]! + 1) =>
  `Row 2, column 4, region ${region} of ${layout.regions.length}, ${size} cells`

it('names the region and its size (TF-87)', () => {
  const size = layout.regions[layout.regionOf[7]!]!.length
  expect(cellLabel(en, layout, 7, view)).toBe(`${place(size)}, empty`)
  expect(cellLabel(en, layout, 7, { ...view, digit: 3, digitStyle: 'given' })).toBe(`${place(size)}, given 3`)
  expect(cellLabel(en, layout, 7, { ...view, digit: 3, digitStyle: 'wrong' })).toBe(`${place(size)}, wrong 3`)
})

it('reads a cell in Dutch', () => {
  const size = layout.regions[layout.regionOf[7]!]!.length
  expect(cellLabel(nl, layout, 7, view)).toBe(
    `Rij 2, kolom 4, gebied ${layout.regionOf[7]! + 1} van ${layout.regions.length}, ${size} vakjes, leeg`,
  )
})

it('reads the notes of an empty cell', () => {
  const size = layout.regions[layout.regionOf[7]!]!.length
  expect(cellLabel(en, layout, 7, { ...view, notes: '12' })).toBe(`${place(size)}, empty, notes 1 2`)
  expect(cellLabel(nl, layout, 7, { ...view, notes: '12' })).toContain(', leeg, notities 1 2')
  expect(cellLabel(en, layout, 7, { ...view, notes: '' })).toBe(`${place(size)}, empty`)
})
