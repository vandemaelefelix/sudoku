import { Asset } from 'expo-asset'
import { Platform } from 'react-native'
import { loadTensorflowModel } from 'react-native-fast-tflite'
import { loadDigitModel } from './model'

jest.mock('expo-asset', () => ({ Asset: { fromModule: jest.fn() } }))

const fakeModel = {
  inputs: [{ shape: [81, 32, 32, 1], dataType: 'float32' }],
  outputs: [{ shape: [81, 10] }, { shape: [81, 4] }],
  runSync: jest.fn(),
} as never

describe('loadDigitModel', () => {
  beforeEach(() => jest.mocked(loadTensorflowModel).mockResolvedValue(fakeModel))
  afterEach(() => jest.restoreAllMocks())

  it('loads the model of the Sudoku scanner with its manifest', async () => {
    const loaded = await loadDigitModel()
    expect(loadTensorflowModel).toHaveBeenCalledWith(1, [])
    expect(loaded.manifest.outputs).toEqual({ digit: 0, kind: 1 })
    expect(loaded.model).toBe(fakeModel)
  })

  it('on Android, loads the model from the file that expo-asset copies', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    const downloadAsync = jest.fn().mockResolvedValue({ localUri: 'file:///data/cache/ExponentAsset-abc.tflite' })
    jest.mocked(Asset.fromModule).mockReturnValue({ downloadAsync } as never)
    await loadDigitModel()
    expect(loadTensorflowModel).toHaveBeenCalledWith({ url: 'file:///data/cache/ExponentAsset-abc.tflite' }, [])
  })

  it('rejects a model that breaks the contract', async () => {
    jest
      .mocked(loadTensorflowModel)
      .mockResolvedValue({ ...(fakeModel as object), inputs: [{ shape: [1], dataType: 'float32' }] } as never)
    await expect(loadDigitModel()).rejects.toThrow('the model input is not float32 [81, 32, 32, 1]')
  })
})
