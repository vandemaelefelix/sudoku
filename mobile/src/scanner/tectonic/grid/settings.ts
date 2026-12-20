// The grid step's settings (the Python scanner's Settings). Derive variants with `{ ...DEFAULT_SETTINGS, pad: 0.08 }`.
export type Settings = {
  readonly detectLongSide: number // px, long side of the image used to find the grid outline
  readonly blurSize: number
  readonly thresholdBlock: number // adaptive threshold of the outline detection
  readonly thresholdC: number
  readonly approxEpsilon: number // contour -> 4 corners
  readonly pad: number // grow the quad by this share before flattening
  readonly inkBlock: number // adaptive threshold on the flattened image
  readonly inkC: number
  readonly cellClose: number // px, closes gaps in the line mask
  readonly latticeGap: number
  readonly trim: boolean
  readonly edgeLineCells: number // shortest straight stroke for the wall widths, in cells
  readonly edgeLineDilate: number // px, grows the strokes that count for the wall widths
  readonly joinGap: number // px, bridge gaps in thin lines before the line filter (0 = off)
  readonly normalize: boolean // divide the photo by a blurred copy of itself first (uneven light, low contrast)
  readonly flatLongSide: number // px, long side of the flattened grid (Python: 1600)
}

export const DEFAULT_SETTINGS: Settings = Object.freeze({
  detectLongSide: 640,
  blurSize: 5,
  thresholdBlock: 11,
  thresholdC: 2,
  approxEpsilon: 0.02,
  pad: 0.04,
  inkBlock: 31,
  inkC: 7,
  cellClose: 21,
  latticeGap: 0.4,
  trim: true,
  edgeLineCells: 0.5,
  edgeLineDilate: 3,
  joinGap: 0,
  normalize: false,
  flatLongSide: 1600,
})
