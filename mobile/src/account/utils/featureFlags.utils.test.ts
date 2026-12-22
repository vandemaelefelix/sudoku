import { flagsFromMetadata } from './featureFlags.utils'

it('turns on the listed flags', () => {
  expect(flagsFromMetadata({ features: ['tectonic'] }).has('tectonic')).toBe(true)
})

it.each([undefined, null, {}, { features: 'tectonic' }, { features: ['other'] }, { features: [] }, 'tectonic'])(
  'leaves every flag off for %j',
  (metadata) => {
    expect(flagsFromMetadata(metadata).size).toBe(0)
  },
)
