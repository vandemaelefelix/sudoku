import { createContext, useContext } from 'react'
import type { FeatureFlag } from '@/constants/featureFlags.constants'

export type FeatureFlags = ReadonlySet<FeatureFlag>

/** The flags of the player. The default is empty: a feature is off until a provider turns it on. */
export const FeatureFlagsContext = createContext<FeatureFlags>(new Set())

export function useFeatureFlags(): FeatureFlags {
  return useContext(FeatureFlagsContext)
}
