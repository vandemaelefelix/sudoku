/** The message id of each Tectonic size name, by its row count. The core table lists the sizes (TF-08). */
export const SIZE_NAMES = {
  5: 'tectonic.size.small',
  8: 'tectonic.size.medium',
  11: 'tectonic.size.large',
} as const

/** The suffix of the test ID of each size button, by its row count. */
export const SIZE_IDS = { 5: 'small', 8: 'medium', 11: 'large' } as const
