import { createMemorySettings } from './memorySettings.testkit'

describe('createMemorySettings', () => {
  it('gives null for a key that was never set', async () => {
    await expect(createMemorySettings().get('sample.key')).resolves.toBeNull()
  })

  it('gives back the value that was set', async () => {
    const settings = createMemorySettings()
    await settings.set('sample.key', 'first')
    await expect(settings.get('sample.key')).resolves.toBe('first')
  })

  it('starts with the given values', async () => {
    await expect(createMemorySettings({ 'sample.key': 'second' }).get('sample.key')).resolves.toBe('second')
  })

  it('keeps each instance apart', async () => {
    const a = createMemorySettings()
    await a.set('sample.key', 'first')
    await expect(createMemorySettings().get('sample.key')).resolves.toBeNull()
  })

  it('reads a value synchronously', () => {
    const settings = createMemorySettings({ a: '1' })
    expect(settings.getSync('a')).toBe('1')
    expect(settings.getSync('missing')).toBeNull()
  })
})
