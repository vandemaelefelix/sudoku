import { Redirect } from 'expo-router'
import { FeatureGate } from '@/components/FeatureGate'
import { PlayScreen } from '@/tectonic/screens/PlayScreen'

export default function TectonicRoute() {
  return (
    <FeatureGate flag="tectonic" fallback={<Redirect href="/" />}>
      <PlayScreen />
    </FeatureGate>
  )
}
