import { Redirect, useRouter } from 'expo-router'
import { useState } from 'react'
import { CorrectionScreen } from '@/tectonic/screens/CorrectionScreen'
import { clearOfferedScan, keepCorrected, offeredScan } from '@/tectonic/utils/scanHandoff'

/** The Tectonic scan after the read: the player fixes digits and walls. Without a scan to fix, it goes home. */
export default function TectonicCorrectRoute() {
  const router = useRouter()
  // The state holds the scan, so clearing the offer does not send a later render home.
  const [scan] = useState(offeredScan)
  if (scan === null) return <Redirect href="/" />
  return (
    <CorrectionScreen
      scan={scan}
      onBack={() => {
        clearOfferedScan()
        router.back()
      }}
      onDone={keepCorrected}
    />
  )
}
