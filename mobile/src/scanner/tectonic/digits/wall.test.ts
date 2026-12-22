import { KIND_CLASSES, DIGIT_CLASSES } from '@/scanner/classifier'
import { decodeMasked, toValues } from './classifier'
import fixture from './wall.fixture.json'

// TF-47, ADR-020: the model sees the full 64 x 64 cell with the grid lines, so thick walls are in its input. The fixture holds the
// model outputs for synthetic printed cells (digits 0 to 5; IBM Plex Sans, Libre Franklin, Merriweather and Noto Sans, all SIL OFL,
// ADR-013) with 0 to 4 thick sides. tools/tectonic-wall-fixture/make_wall_fixture.py makes it with the model of the app. It has no
// photos (SUD-08). It does not prove accuracy on handwriting or on real photos.

type Row = { digit: number; thick: number; digitProbs: number[]; kindProbs: number[] }
const rows: Row[] = (fixture.rows as number[][]).map((r) => ({
  digit: r[0] ?? 0,
  thick: r[1] ?? 0,
  digitProbs: r.slice(2, 2 + DIGIT_CLASSES),
  kindProbs: r.slice(2 + DIGIT_CLASSES),
}))

/** Region size 5 is the largest the rules of the generator allow. The scan allows 9. Both masks must work. */
function readAll(selected: Row[], maxDigit: number) {
  const readings = decodeMasked(
    {
      digit: Float32Array.from(selected.flatMap((r) => r.digitProbs)),
      kind: Float32Array.from(selected.flatMap((r) => r.kindProbs)),
    },
    selected.length,
    selected.map(() => maxDigit),
  )
  return { readings, values: toValues(readings) }
}

function accuracy(selected: Row[], maxDigit: number): number {
  const { readings } = readAll(selected, maxDigit)
  return readings.filter((r, i) => r.digit === selected[i]?.digit).length / selected.length
}

describe('digits next to thick walls (TF-47)', () => {
  const plain = rows.filter((r) => r.thick === 0)

  it('has cells for every number of thick sides', () => {
    for (let thick = 0; thick <= 4; thick++) expect(rows.filter((r) => r.thick === thick).length).toBeGreaterThan(50)
  })

  it.each([5, 9])('does not lose accuracy next to a thick wall (region size %i)', (maxDigit) => {
    const base = accuracy(plain, maxDigit)
    expect(base).toBeGreaterThanOrEqual(0.99)
    for (let thick = 1; thick <= 4; thick++) {
      expect(
        accuracy(
          rows.filter((r) => r.thick === thick),
          maxDigit,
        ),
      ).toBeGreaterThanOrEqual(base - 0.01)
    }
  })

  it('reads the digit as printed and does not mark the cell for the correction step', () => {
    const walled = rows.filter((r) => r.thick > 0)
    const { readings, values } = readAll(walled, 5)
    const kindPrinted = readings.filter((r, i) => (walled[i]?.digit ?? 0) > 0 && r.kind === KIND_CLASSES[1])
    expect(kindPrinted.length / walled.filter((r) => r.digit > 0).length).toBeGreaterThanOrEqual(0.99)
    expect(values.check.length / walled.length).toBeLessThanOrEqual(0.02)
  })
})
