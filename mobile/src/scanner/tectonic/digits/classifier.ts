import type { Img } from '@/scanner/tectonic/cv/cv'
// The model call and its contract checks are the same as in the Sudoku scanner (same tflite file). Only the batching differs.
import {
  DIGIT_CLASSES,
  KIND_CLASSES,
  type Kind,
  type OutputIndex,
  type RawOutputs,
  runModel,
  type TfliteModel,
} from '@/scanner/classifier'
import { CELLS, packBatch, preprocessCells } from './preprocess'

/**
 * digit: 0 = empty. digitConfidence: the probability of the digit among the classes 0..maxDigit. kindConfidence: the top kind
 * probability. confidence: the lower of the two. validPair: false when the digit and the kind cannot go together.
 */
export type DigitReading = {
  digit: number
  kind: Kind
  confidence: number
  digitConfidence: number
  kindConfidence: number
  validPair: boolean
}

/** Index of the highest value in values[start .. start + width). A tie goes to the first. */
function argmax(values: Float32Array, start: number, width: number): number {
  'worklet'
  let best = 0
  for (let c = 1; c < width; c++) if ((values[start + c] ?? 0) > (values[start + best] ?? 0)) best = c
  return best
}

/** Decodes the first `count` cells of one batch. Cell n can only read a digit 0..maxDigit[n]: its region size, clamped to 1..9. */
export function decodeMasked(raw: RawOutputs, count: number, maxDigit: ArrayLike<number>): DigitReading[] {
  'worklet'
  const kinds = KIND_CLASSES.length
  const readings: DigitReading[] = []
  for (let n = 0; n < count; n++) {
    const max = Math.min(Math.max(Math.floor(maxDigit[n] ?? DIGIT_CLASSES - 1), 1), DIGIT_CLASSES - 1)
    const digit = argmax(raw.digit, n * DIGIT_CLASSES, max + 1)
    const kindIndex = argmax(raw.kind, n * kinds, kinds)
    const kind = KIND_CLASSES[kindIndex]
    if (kind === undefined) throw new RangeError(`kind index ${kindIndex} is out of range`)
    let allowed = 0
    for (let c = 0; c <= max; c++) allowed += raw.digit[n * DIGIT_CLASSES + c] ?? 0
    const digitConfidence = allowed > 0 ? (raw.digit[n * DIGIT_CLASSES + digit] ?? 0) / allowed : 0
    const kindConfidence = raw.kind[n * kinds + kindIndex] ?? 0
    const validPair = digit === 0 ? kind === 'none' || kind === 'notes' : kind === 'printed' || kind === 'handwritten'
    readings.push({
      digit,
      kind,
      confidence: Math.min(digitConfidence, kindConfidence),
      digitConfidence,
      kindConfidence,
      validPair,
    })
  }
  return readings
}

/** The raw outputs of the model for some cells: one RawOutputs for each batch of 81. */
export type CellScores = { count: number; batches: RawOutputs[] }

/** Runs `run` on ceil(n / 81) batches. The last batch is padded with white cells. */
export function scoreCells(run: (input: Float32Array) => RawOutputs, cells: Img[]): CellScores {
  'worklet'
  const batches: RawOutputs[] = []
  for (let start = 0; start < cells.length; start += CELLS) {
    batches.push(run(preprocessCells(packBatch(cells, start), cells.length - start)))
  }
  return { count: cells.length, batches }
}

/** Decodes scored cells. The scores come first, so the region sizes can come later (they set maxDigit). */
export function decodeScores(scores: CellScores, maxDigit: number[]): DigitReading[] {
  'worklet'
  if (maxDigit.length !== scores.count)
    throw new RangeError(`${scores.count} cells but ${maxDigit.length} region sizes`)
  const readings: DigitReading[] = []
  for (let b = 0; b < scores.batches.length; b++) {
    const start = b * CELLS
    const count = Math.min(CELLS, scores.count - start)
    const batch = scores.batches[b]
    if (batch == null) throw new RangeError(`batch ${b} is missing`)
    for (const reading of decodeMasked(batch, count, maxDigit.slice(start, start + count))) readings.push(reading)
  }
  return readings
}

/** The model scores of `cells`. Runs on the scanner runtime: pass `model` and `outputs` as arguments, not as a closure. */
export function scoreTflite(model: TfliteModel, outputs: OutputIndex, cells: Img[]): CellScores {
  'worklet'
  return scoreCells((input) => runModel(model, outputs, input), cells)
}

// ------------------------------------------------------------------------------------------------ confidence gate

/** A digit read with a lower digit confidence is dropped: the cell stays empty. */
export const MIN_DIGIT_CONFIDENCE = 0.5
/**
 * A digit read with a lower digit confidence is kept, but the correction step marks the cell. In spike 1 the phantom digits read
 * on faint marks had a confidence of 0.84 or less. The level is not tuned on labelled photos.
 */
export const CHECK_DIGIT_CONFIDENCE = 0.9
/** A given needs the kind `printed` with at least this kind confidence. */
export const GIVEN_MIN_KIND_CONFIDENCE = 0.8

/**
 * givens, entries: one number for each cell, 0 = none. A cell is in at most one of them.
 * check: the cells that the correction step marks, in order. A cell is marked when a digit is dropped, when the digit confidence
 * is below CHECK_DIGIT_CONFIDENCE, or when the digit and the kind cannot go together (for example ink with no digit).
 */
export type CellValues = { givens: number[]; entries: number[]; check: number[] }

/** Splits readings into givens (sure printed digits) and entries (every other digit), and gates the cells for the correction step. */
export function toValues(readings: DigitReading[]): CellValues {
  'worklet'
  const givens = Array.from<number>({ length: readings.length }).fill(0)
  const entries = Array.from<number>({ length: readings.length }).fill(0)
  const check: number[] = []
  for (let i = 0; i < readings.length; i++) {
    const reading = readings[i]
    if (reading == null) continue
    const dropped = reading.digit > 0 && reading.digitConfidence < MIN_DIGIT_CONFIDENCE
    const unsure = reading.digit > 0 && reading.digitConfidence < CHECK_DIGIT_CONFIDENCE
    if (dropped || unsure || !reading.validPair) check.push(i)
    if (reading.digit === 0 || dropped) continue
    if (reading.kind === 'printed' && reading.kindConfidence >= GIVEN_MIN_KIND_CONFIDENCE) givens[i] = reading.digit
    else entries[i] = reading.digit
  }
  return { givens, entries, check }
}
