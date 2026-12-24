import { native } from '@modules/tectonic-generator/native'

/** Holds the next generation of the Jest stand-in until the returned function is called. */
export function holdGeneration(): () => void {
  const generate = jest.mocked(native.generate).getMockImplementation()!
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  jest.mocked(native.generate).mockImplementationOnce(async (...request) => {
    await held
    return generate(...request)
  })
  return release
}
