import { CUSTOM_REGION_MAX, CUSTOM_REGION_MIN } from '@/home/constants/customTectonic.constants'

/** The area sizes that the segmented control shows: 4 to 9. */
export const REGION_SIZES: readonly number[] = Array.from(
  { length: CUSTOM_REGION_MAX - CUSTOM_REGION_MIN + 1 },
  (_, index) => CUSTOM_REGION_MIN + index,
)
