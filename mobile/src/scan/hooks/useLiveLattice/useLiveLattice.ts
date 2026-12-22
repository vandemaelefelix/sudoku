import { useCallback, useState } from 'react'
import { type SharedValue, useAnimatedReaction } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { type EffectLattice, plainLattice } from '@/scan/effects/common/lattice'
import type { FrameDetection } from '@/scan/hooks/useFrameTracking'

/** The lattice before the live estimate has a size. A Tectonic board is often 5 cells wide or tall. */
export const DEFAULT_LIVE_LATTICE: EffectLattice = plainLattice(5, 5)

/** The reaction compares one number: rows x 100 + cols. 0 = no live lattice in this frame. */
const KEY_RADIX = 100

/**
 * The lattice that the overlay draws on, from the live lattice estimate of the frame detector. It keeps the last size when a
 * frame has no estimate, so the dots do not jump back to 5 x 5 when a frame drops it.
 */
export function useLiveLattice(detection: SharedValue<FrameDetection | null>): EffectLattice {
  const [lattice, setLattice] = useState(DEFAULT_LIVE_LATTICE)
  const update = useCallback((rows: number, cols: number) => {
    setLattice((current) => (current.rows === rows && current.cols === cols ? current : plainLattice(rows, cols)))
  }, [])
  useAnimatedReaction(
    () => {
      const live = detection.value?.lattice
      return live == null ? 0 : live.rows * KEY_RADIX + live.cols
    },
    (key, previous) => {
      if (key === 0 || key === previous) return
      scheduleOnRN(update, Math.floor(key / KEY_RADIX), key % KEY_RADIX)
    },
  )
  return lattice
}
