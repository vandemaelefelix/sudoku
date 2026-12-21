/** The message id of each Tectonic size name, by its row count. The core table lists the sizes (TF-08). */
export const SIZE_NAMES = {
  5: 'tectonic.size.small',
  8: 'tectonic.size.medium',
  11: 'tectonic.size.large',
} as const

/** The suffix of the test ID of each size, by its row count. */
export const SIZE_IDS = { 5: 'small', 8: 'medium', 11: 'large' } as const

/** The name that a big grid shows in place of Small, Medium or Large. A development build shows it, in Debug and in Release. */
export const DEV_NAME = 'Dev'

/** The big grids that a development build adds, in Debug and in Release, to the sheet, to test the limits of zoom. The core table stays as it is. */
export const DEV_SIZES = [
  { rows: 12, cols: 10 },
  { rows: 14, cols: 14 },
  { rows: 16, cols: 16 },
  { rows: 20, cols: 20 },
] as const
