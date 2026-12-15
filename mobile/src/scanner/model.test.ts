import { Asset } from 'expo-asset'
import { Platform } from 'react-native'
import { loadTensorflowModel } from 'react-native-fast-tflite'
import { loadClassifier } from './model'

jest.mock('expo-asset', () => ({ Asset: { fromModule: jest.fn() } }))

const fakeModel = {
  inputs: [{ shape: [81, 32, 32, 1], dataType: 'float32' }],
  outputs: [{ shape: [81, 10] }, { shape: [81, 4] }],
  runSync: jest.fn(),
} as never

function assetWith(localUri: string | null) {
  const downloadAsync = jest.fn().mockResolvedValue({ localUri })
  jest.mocked(Asset.fromModule).mockReturnValue({ downloadAsync } as never)
}

describe('loadClassifier', () => {
  beforeEach(() => jest.mocked(loadTensorflowModel).mockResolvedValue(fakeModel))
  afterEach(() => jest.restoreAllMocks())

  it('loads the bundled model on the CPU and checks it against the manifest', async () => {
    const classifier = await loadClassifier()
    expect(loadTensorflowModel).toHaveBeenCalledWith(1, [])
    expect(Asset.fromModule).not.toHaveBeenCalled()
    expect(classifier.manifest.contract.startsWith('2.')).toBe(true)
  })

  describe('on Android', () => {
    beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'))

    it('loads the model from the file that expo-asset copies', async () => {
      assetWith('file:///data/cache/ExponentAsset-abc.tflite')
      await loadClassifier()
      expect(Asset.fromModule).toHaveBeenCalledWith(1)
      expect(loadTensorflowModel).toHaveBeenCalledWith({ url: 'file:///data/cache/ExponentAsset-abc.tflite' }, [])
    })

    it('rejects when expo-asset gives no file', async () => {
      assetWith(null)
      await expect(loadClassifier()).rejects.toThrow('expo-asset gave no file for the model')
    })
  })
})
