import type { ReactNode } from 'react'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import type { FeatureFlag } from '@/constants/featureFlags.constants'

type FeatureGateProps = {
  flag: FeatureFlag
  /** What the player sees while the flag is off. Nothing by default. */
  fallback?: ReactNode
  children: ReactNode
}

/** Renders the children only when the flag is on. */
export function FeatureGate({ flag, fallback = null, children }: FeatureGateProps) {
  return useFeatureFlag(flag) ? children : fallback
}
