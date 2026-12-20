import { Redirect, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { FeatureGate } from '@/components/FeatureGate'
import { CorrectionScreen } from '@/tectonic/screens/CorrectionScreen'
import { useTectonicStart } from '@/tectonic/hooks/useTectonicStart'
import { checkTectonicPlay } from '@/tectonic/utils/play.utils'
import { clearOfferedScan, offeredScan } from '@/tectonic/utils/scanHandoff'

// The busy state needs one frame before the solver and the grader block the JS thread on a large board.
const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/** The Tectonic scan after the read: the player fixes digits and walls, then the play gate decides. Without a scan to fix, it goes home. */
function TectonicCorrect() {
  const router = useRouter()
  const start = useTectonicStart()
  // The state holds the scan, so clearing the offer does not send a later render home.
  const [scan] = useState(offeredScan)
  // Android hardware back leaves without onBack. The scan must not outlive the screen (SUD-02).
  useEffect(() => clearOfferedScan, [])
  const done = useCallback(
    async ({ puzzle, entries }: Parameters<Parameters<typeof CorrectionScreen>[0]['onDone']>[0]) => {
      await nextFrame()
      const check = checkTectonicPlay(puzzle, entries)
      if (!check.ok) return check.block
      // Replace, not push: Back on the game goes home. A cancelled replace keeps the scan to correct.
      await start.playScan(check.start, () => router.replace('/tectonic'))
      return null
    },
    [start, router],
  )
  if (scan === null) return <Redirect href="/" />
  return (
    <CorrectionScreen
      scan={scan}
      onBack={() => {
        clearOfferedScan()
        router.back()
      }}
      onDone={done}
    />
  )
}

export default function TectonicCorrectRoute() {
  return (
    <FeatureGate flag="tectonic" fallback={<Redirect href="/" />}>
      <TectonicCorrect />
    </FeatureGate>
  )
}
