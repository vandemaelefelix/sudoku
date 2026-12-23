import { type SkImage, type SkPaint, type SkRect, Skia } from '@shopify/react-native-skia'
import { makeStarSprite } from './common/sprite'
import { SPRITE_SIZE } from '@/scan/effects/common/common.constants'

/**
 * Resources that the overlay makes once on the JS thread, so the dots never make them per frame.
 * drawField sets the colour and alpha of a paint before each use.
 * ink: the box-line colour of the correction grid in the current theme, as RGB, each 0..1.
 */
export type DrawKit = {
  sprite: SkImage
  spriteRect: SkRect
  fill: SkPaint
  atlas: SkPaint
  ink: [number, number, number]
}

/** hex: '#rrggbb'. Returns each channel as 0..1. */
function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [((value >> 16) & 0xff) / 255, ((value >> 8) & 0xff) / 255, (value & 0xff) / 255]
}

/**
 * Runs on the JS thread, once per theme. Skia objects are host objects, so the frame worklet can capture the kit.
 * ink: '#rrggbb'.
 */
export function makeDrawKit(ink: string): DrawKit {
  const fill = Skia.Paint()
  fill.setAntiAlias(true)
  const atlas = Skia.Paint()
  atlas.setAntiAlias(true)
  return {
    sprite: makeStarSprite(),
    spriteRect: Skia.XYWHRect(0, 0, SPRITE_SIZE, SPRITE_SIZE),
    fill,
    atlas,
    ink: rgb(ink),
  }
}
