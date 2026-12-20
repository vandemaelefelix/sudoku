/** Every feature that a flag can gate. Add a name here first, then gate the feature with it. */
export const FEATURE_FLAGS = ['tectonic'] as const

export type FeatureFlag = (typeof FEATURE_FLAGS)[number]
