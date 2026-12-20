import { Redirect, useRouter } from 'expo-router'
import { FeatureGate } from '@/components/FeatureGate'
import { TechniquesScreen } from '@/tectonic/screens/TechniquesScreen'

export default function TectonicTechniquesRoute() {
  const router = useRouter()
  return (
    <FeatureGate flag="tectonic" fallback={<Redirect href="/" />}>
      <TechniquesScreen
        onBack={() => router.back()}
        onOpen={(id) => router.push({ pathname: '/tectonic/techniques/[id]', params: { id } })}
      />
    </FeatureGate>
  )
}
