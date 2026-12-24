import { native } from '@modules/tectonic-generator/native'

jest.unmock('@modules/tectonic-generator/native')
jest.mock('expo', () => ({
  requireNativeModule: () => {
    throw new Error("Cannot find native module 'TectonicGenerator'")
  },
}))

it('fails at the call, not at the import, in a build without the module', async () => {
  await expect(native.generate(1, 5, 4, 0, 5)).rejects.toThrow('TectonicGenerator')
})
