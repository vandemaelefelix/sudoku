import { FEATURE_FLAGS, type FeatureFlag } from '@/constants/featureFlags.constants'

/**
 * The flags in the Clerk `publicMetadata` of the user: `{ "features": ["tectonic"] }`. Anything else turns no flag on,
 * so a missing, malformed or unknown entry leaves the feature off.
 */
export function flagsFromMetadata(metadata: unknown): ReadonlySet<FeatureFlag> {
  const features = (metadata as { features?: unknown } | null | undefined)?.features
  if (!Array.isArray(features)) return new Set()
  return new Set(FEATURE_FLAGS.filter((flag) => features.includes(flag)))
}
