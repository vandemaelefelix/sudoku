import type { Cv, Img } from '@/scanner/tectonic/cv/cv'
import type { OutputIndex, TfliteModel } from '@/scanner/classifier'
import { type CellGrid, cutCells } from './cells'
import { type CellScores, scoreTflite } from './classifier'

/** Cuts every lattice cell out of the flat image and scores it. The caller decodes with the region sizes (`decodeScores`). */
export function readCells(cv: Cv, flat: Img, grid: CellGrid, model: TfliteModel, outputs: OutputIndex): CellScores {
  'worklet'
  return scoreTflite(model, outputs, cutCells(cv, flat, grid))
}
