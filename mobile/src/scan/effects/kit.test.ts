import { Skia } from '@shopify/react-native-skia'
import { makeDrawKit } from './kit'
import { cobalt } from '@/theme/themes/cobalt'
import { forest } from '@/theme/themes/forest'

describe('makeDrawKit', () => {
  it.each([cobalt, forest])('gives the $name ink it is given as RGB from 0 to 1', (theme) => {
    const ink = theme.components.grid.boxLine
    const value = Number.parseInt(ink.slice(1), 16)
    expect(makeDrawKit(ink).ink).toEqual([(value >> 16) / 255, ((value >> 8) & 0xff) / 255, (value & 0xff) / 255])
  })

  it('makes the star sprite once', () => {
    makeDrawKit(cobalt.components.grid.boxLine)
    expect(jest.mocked(Skia.Surface.Make)).toHaveBeenCalledTimes(1)
  })
})
