import type { FeatureFlag } from '@/constants/featureFlags.constants'
import { useFeatureFlags } from '@/hooks/useFeatureFlags'

export function useFeatureFlag(flag: FeatureFlag): boolean {
  return useFeatureFlags().has(flag)
}
