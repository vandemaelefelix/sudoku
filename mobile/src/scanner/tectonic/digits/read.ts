import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import type { OutputIndex, TfliteModel } from '@/scanner/classifier'
import { errorMessage } from '@/utils/log.utils'
import { type CellGrid, cutCells } from './cells'
import { type CellScores, scoreTflite } from './classifier'

export type ReadResult = { ok: true; scores: CellScores } | { ok: false; reason: string }

/**
 * Cuts every lattice cell out of the flat image and scores it. The caller decodes the scores with the region sizes (`decodeScores`).
 * Never throws: a corner that was not placed, a cell that is not a quad or a failing model give `ok: false`.
 */
export function readCells(cv: Cv, flat: Img, grid: CellGrid, model: TfliteModel, outputs: OutputIndex): ReadResult {
  'worklet'
  try {
    return { ok: true, scores: scoreTflite(model, outputs, cutCells(cv, flat, grid)) }
  } catch (error) {
    return { ok: false, reason: errorMessage(error) }
  }
}
