import type { Img } from '@/scanner/tectonic/cv/cv'
import { DIGIT_CLASSES, KIND_CLASSES, type RawOutputs } from '@/scanner/classifier'
import {
  CHECK_DIGIT_CONFIDENCE,
  decodeMasked,
  decodeScores,
  type DigitReading,
  scoreCells,
  scoreTflite,
  toValues,
} from './classifier'
import { CELL_BYTES, CELL_SIZE, CELLS, INPUT_LENGTH, INPUT_SIZE } from './preprocess'

const K = KIND_CLASSES.length
const PER_CELL = INPUT_SIZE * INPUT_SIZE

function cell(value: number): Img {
  return { data: new Uint8Array(CELL_BYTES).fill(value), width: CELL_SIZE, height: CELL_SIZE, channels: 3 }
}

/** Cell i is gray 254 - i, so the model input holds (i + 1) / 255. White padding is 0. */
const idCell = (i: number) => cell(254 - i)
const idOf = (input: Float32Array, n: number) => Math.round((input[n * PER_CELL] ?? 0) * 255) - 1

/**
 * A stub of the model. A real cell i gets 0.6 on the digit (i % 9) + 1 and 0.4 on 9, so the mask matters, and the kind printed.
 * Padding is read as empty. `batches` records the ids that each batch held.
 */
function stubModel() {
  const batches: number[][] = []
  const run = (input: Float32Array): RawOutputs => {
    expect(input).toHaveLength(INPUT_LENGTH)
    const digit = new Float32Array(CELLS * DIGIT_CLASSES)
    const kind = new Float32Array(CELLS * K)
    const ids: number[] = []
    for (let n = 0; n < CELLS; n++) {
      const id = idOf(input, n)
      ids.push(id)
      if (id < 0) {
        digit[n * DIGIT_CLASSES] = 1
        kind[n * K] = 1
        continue
      }
      digit[n * DIGIT_CLASSES + (id % 9) + 1] = 0.6
      digit[n * DIGIT_CLASSES + 9] = (digit[n * DIGIT_CLASSES + 9] ?? 0) + 0.4
      kind[n * K + 1] = 1
    }
    batches.push(ids)
    return { digit, kind }
  }
  return { run, batches }
}

function raw(digitRows: number[][], kindRows: number[][]): RawOutputs {
  return { digit: Float32Array.from(digitRows.flat()), kind: Float32Array.from(kindRows.flat()) }
}

describe('decodeMasked', () => {
  const digitRow = [0.05, 0.3, 0.05, 0, 0.6, 0, 0, 0, 0, 0]
  const kindRow = [0, 0.2, 0.8, 0]

  it('takes the best digit within 0..maxDigit and renormalises the confidence', () => {
    const out = decodeMasked(raw([digitRow, digitRow, digitRow], [kindRow, kindRow, kindRow]), 3, [9, 3, 2])
    expect(out.map((r) => r.digit)).toEqual([4, 1, 1])
    expect(out[1]).toMatchObject({ kind: 'handwritten', validPair: true })
    expect(out[1]?.digitConfidence).toBeCloseTo(0.75, 6)
    expect(out[1]?.confidence).toBeCloseTo(0.75, 6)
  })

  it('clamps maxDigit to 1..9 and keeps ties on the first class', () => {
    const tie = [0.4, 0.4, 0.2, 0, 0, 0, 0, 0, 0, 0]
    const out = decodeMasked(raw([tie, digitRow], [kindRow, kindRow]), 2, [0, 42])
    expect(out.map((r) => r.digit)).toEqual([0, 4])
  })

  it('decodes only `count` cells', () => {
    expect(decodeMasked(raw([digitRow, digitRow], [kindRow, kindRow]), 1, [9])).toHaveLength(1)
  })

  it('marks an empty cell with a digit kind, and a digit with the kind none, as an invalid pair', () => {
    const empty = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    const out = decodeMasked(raw([empty, digitRow], [kindRow, [1, 0, 0, 0]]), 2, [9, 9])
    expect(out.map((r) => r.validPair)).toEqual([false, false])
  })
})

describe('scoreCells and decodeScores', () => {
  it.each([1, 56, 81, 82, 200])('%i cells make ceil(n / 81) padded batches and keep the order', (n) => {
    const { run, batches } = stubModel()
    const cells = Array.from({ length: n }, (_, i) => idCell(i))
    const readings = decodeScores(scoreCells(run, cells), Array.from<number>({ length: n }).fill(9))
    expect(batches).toHaveLength(Math.ceil(n / CELLS))
    expect(batches.flat().filter((id) => id >= 0)).toEqual(cells.map((_, i) => i))
    expect(batches.flat().filter((id) => id < 0)).toHaveLength(batches.length * CELLS - n)
    expect(readings.map((r) => r.digit)).toEqual(cells.map((_, i) => (i % 9) + 1))
  })

  it('masks each cell with its own region size, also in the second batch', () => {
    const { run } = stubModel()
    const n = 90
    const cells = Array.from({ length: n }, (_, i) => idCell(i))
    const max = Array.from({ length: n }, (_, i) => (i === 8 || i === 89 ? 5 : 9))
    const readings = decodeScores(scoreCells(run, cells), max)
    // Cells 8 and 89 would read 9. The stub has no probability within 0..5, so the first class wins.
    expect(readings[8]?.digit).toBe(0)
    expect(readings[89]?.digit).toBe(0)
    expect(readings[17]?.digit).toBe(9)
  })

  it('rejects a region size list of the wrong length', () => {
    const scores = scoreCells(stubModel().run, [idCell(0)])
    expect(() => decodeScores(scores, [])).toThrow(RangeError)
  })
})

describe('scoreTflite', () => {
  it('runs one batch for each 81 cells and follows the output order of the manifest', () => {
    const { run } = stubModel()
    let calls = 0
    const model = {
      inputs: [{ shape: [81, 32, 32, 1], dataType: 'float32' }],
      outputs: [{ shape: [81, 4] }, { shape: [81, 10] }],
      runSync(inputs: ArrayBuffer[]) {
        calls++
        const out = run(new Float32Array(inputs[0] as ArrayBuffer))
        return [out.kind.buffer as ArrayBuffer, out.digit.buffer as ArrayBuffer]
      },
    }
    const cells = Array.from({ length: 100 }, (_, i) => idCell(i))
    const readings = decodeScores(
      scoreTflite(model, { digit: 1, kind: 0 }, cells),
      Array.from<number>({ length: 100 }).fill(9),
    )
    expect(calls).toBe(2)
    expect(readings[99]).toMatchObject({ digit: (99 % 9) + 1, kind: 'printed' })
  })
})

const reading = (
  digit: number,
  kind: DigitReading['kind'],
  digitConfidence: number,
  kindConfidence: number,
): DigitReading => ({
  digit,
  kind,
  digitConfidence,
  kindConfidence,
  confidence: Math.min(digitConfidence, kindConfidence),
  validPair: digit === 0 ? kind === 'none' || kind === 'notes' : kind === 'printed' || kind === 'handwritten',
})

describe('toValues (given, entry and the confidence gate)', () => {
  it('locks only sure printed digits and makes every other digit an entry', () => {
    const values = toValues([
      reading(0, 'none', 0.99, 0.99),
      reading(3, 'printed', 0.99, 0.8),
      reading(3, 'printed', 0.99, 0.79),
      reading(4, 'handwritten', 0.95, 0.99),
    ])
    expect(values.givens).toEqual([0, 3, 0, 0])
    expect(values.entries).toEqual([0, 0, 3, 4])
    expect(values.check).toEqual([])
  })

  it('drops a digit below 0.5 and marks it', () => {
    const values = toValues([reading(5, 'printed', 0.49, 0.99)])
    expect(values.givens).toEqual([0])
    expect(values.entries).toEqual([0])
    expect(values.check).toEqual([0])
  })

  it('keeps a digit between 0.5 and the check level and marks it', () => {
    const values = toValues([
      reading(2, 'handwritten', CHECK_DIGIT_CONFIDENCE - 0.01, 0.99),
      reading(2, 'handwritten', CHECK_DIGIT_CONFIDENCE, 0.99),
    ])
    expect(values.entries).toEqual([2, 2])
    expect(values.check).toEqual([0])
  })

  it('marks a cell whose digit and kind cannot go together', () => {
    const values = toValues([reading(0, 'printed', 0.99, 0.99), reading(2, 'none', 0.99, 0.99)])
    expect(values.check).toEqual([0, 1])
    expect(values.entries).toEqual([0, 2])
  })
})
