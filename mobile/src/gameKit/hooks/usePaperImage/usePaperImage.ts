import { AlphaType, ColorType, Skia, type SkImage } from '@shopify/react-native-skia'
import { useMemo, useState } from 'react'

/** A picture as RGBA bytes with full alpha: width * height * 4. */
export type PaperPixels = { data: Uint8Array; width: number; height: number }

/**
 * The picture as a Skia image, or undefined when there is none, when `enabled` has not been true yet, or when Skia cannot make
 * one. The image waits for the first `enabled`, so the scan transition pays nothing for it. The image stays in memory (SUD-02).
 * The hook never disposes it: Skia frees it with the garbage collector, as it frees the flat grid of the Sudoku scan.
 */
export function usePaperImage(pixels: PaperPixels | undefined, enabled: boolean): SkImage | undefined {
  const [wanted, setWanted] = useState(enabled)
  if (enabled && !wanted) setWanted(true)
  return useMemo(() => {
    if (pixels === undefined || !wanted) return undefined
    const data = Skia.Data.fromBytes(pixels.data)
    try {
      return (
        Skia.Image.MakeImage(
          { width: pixels.width, height: pixels.height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Opaque },
          data,
          pixels.width * 4,
        ) ?? undefined
      )
    } finally {
      data.dispose()
    }
  }, [pixels, wanted])
}
