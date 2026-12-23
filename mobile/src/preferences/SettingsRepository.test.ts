import Storage from 'expo-sqlite/kv-store'
import { createSettingsRepository, kvSettings } from './SettingsRepository'

function fakeStore() {
  return {
    getItemAsync: jest.fn(async (_key: string): Promise<string | null> => 'first'),
    getItemSync: jest.fn((_key: string): string | null => 'first'),
    setItemAsync: jest.fn(async (_key: string, _value: string) => undefined),
  }
}

describe('createSettingsRepository', () => {
  it('reads a key from the store', async () => {
    const store = fakeStore()
    await expect(createSettingsRepository(store).get('sample.key')).resolves.toBe('first')
    expect(store.getItemAsync).toHaveBeenCalledWith('sample.key')
  })

  it('reads a key synchronously, for the theme before the first frame', () => {
    const store = fakeStore()
    expect(createSettingsRepository(store).getSync('theme.preference')).toBe('first')
    expect(store.getItemSync).toHaveBeenCalledWith('theme.preference')
  })

  it('writes a key to the store', async () => {
    const store = fakeStore()
    await createSettingsRepository(store).set('sample.key', 'second')
    expect(store.setItemAsync).toHaveBeenCalledWith('sample.key', 'second')
  })
})

describe('kvSettings', () => {
  it('gives null for a key that was never set', async () => {
    await expect(kvSettings.get('never-set')).resolves.toBeNull()
  })

  it('keeps a value in the expo-sqlite key-value store', async () => {
    await kvSettings.set('sample.key', 'second')
    await expect(kvSettings.get('sample.key')).resolves.toBe('second')
    expect(jest.mocked(Storage.setItemAsync)).toHaveBeenCalledWith('sample.key', 'second')
  })

  it('reads a value it set, synchronously', async () => {
    await kvSettings.set('k', 'v')
    expect(kvSettings.getSync('k')).toBe('v')
  })
})
