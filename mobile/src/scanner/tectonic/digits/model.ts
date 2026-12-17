import { loadClassifier } from '@/scanner/model'
import type { ModelManifest, TfliteModel } from '@/scanner/classifier'

/** The model and its manifest, for `scoreTflite` on the scanner runtime. */
export type DigitModel = { model: TfliteModel; manifest: ModelManifest }

/**
 * The Tectonic digit step uses the same tflite file as the Sudoku scanner (TF-45), so it uses the same loader: the loader copies
 * the model to a file on Android and checks the tensor shapes. A second loader would be a second Android path to keep true.
 */
export async function loadDigitModel(): Promise<DigitModel> {
  const { model, manifest } = await loadClassifier()
  return { model, manifest }
}
