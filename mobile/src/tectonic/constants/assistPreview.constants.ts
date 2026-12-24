/**
 * The puzzle of the settings preview: 5 x 4, one solution. It is fixed, so the preview needs no wait for the
 * generator and looks the same on every device.
 */
export const PREVIEW_PUZZLE = {
  rows: 5,
  cols: 4,
  regionOf: [0, 1, 1, 1, 0, 1, 1, 2, 0, 0, 2, 2, 0, 3, 3, 2, 3, 3, 3, 2],
  givens: [0, 0, 3, 0, 5, 0, 0, 0, 4, 0, 0, 5, 0, 5, 2, 0, 0, 1, 0, 4],
  solution: [3, 1, 3, 5, 5, 2, 4, 2, 4, 1, 3, 5, 2, 5, 2, 1, 4, 1, 3, 4],
}
