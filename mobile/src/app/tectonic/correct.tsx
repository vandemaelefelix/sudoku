import { Redirect, useRouter } from 'expo-router'
import { CorrectionScreen } from '@/tectonic/screens/CorrectionScreen'
import { keepCorrected, offeredScan } from '@/tectonic/utils/scanHandoff'

/** The Tectonic scan after the read: the player fixes digits and walls. Without a scan to fix, it goes home. */
export default function TectonicCorrectRoute() {
  const router = useRouter()
  const scan = offeredScan()
  if (scan === null) return <Redirect href="/" />
  return <CorrectionScreen scan={scan} onBack={() => router.back()} onDone={keepCorrected} />
}
