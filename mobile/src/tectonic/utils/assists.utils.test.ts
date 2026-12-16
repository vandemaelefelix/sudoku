import { DEFAULT_TECTONIC_ASSISTS } from '@/tectonic/constants/assists.constants'
import { parseTectonicAssists } from './assists.utils'

it.each([null, 'not json', '7', 'null'])('gives every assist on for %s', (value) => {
  expect(parseTectonicAssists(value)).toEqual(DEFAULT_TECTONIC_ASSISTS)
})

it('reads each saved assist and starts a missing or broken one on', () => {
  expect(parseTectonicAssists('{"region":false,"neighbours":"no"}')).toEqual({
    region: false,
    neighbours: true,
    sameNumbers: true,
  })
})
