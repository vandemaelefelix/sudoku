import { Asset } from 'expo-asset'
import { Platform } from 'react-native'
import { loadTensorflowModel, type ModelSource } from 'react-native-fast-tflite'
import manifest from '@assets/models/manifest.json'
// `just install-model <run>` writes this file. It is not in git (ADR-007, amendment), so a clone without it does not bundle.
import modelFile from '@assets/models/cell-classifier.tflite'
import { checkManifest, type Classifier, createClassifier } from './classifier'

/** Loads the model on the CPU: fast-tflite 3 has no working Metal delegate (model contract). */
export async function loadClassifier(): Promise<Classifier> {
  const checked = checkManifest(manifest)
  const model = await loadTensorflowModel(await modelSource(), [])
  return createClassifier(model, checked)
}

/**
 * An Android release build bundles the model as a raw resource. The Android loader of fast-tflite 3.0.1 reads only a URL, so
 * expo-asset copies the model to a file in the cache first.
 */
async function modelSource(): Promise<ModelSource> {
  if (Platform.OS !== 'android') return modelFile
  const asset = await Asset.fromModule(modelFile).downloadAsync()
  if (asset.localUri == null) throw new Error('expo-asset gave no file for the model')
  return { url: asset.localUri }
}
