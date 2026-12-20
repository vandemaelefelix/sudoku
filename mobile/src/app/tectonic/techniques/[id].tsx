import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { FeatureGate } from '@/components/FeatureGate'
import { TechniqueScreen } from '@/tectonic/screens/TechniqueScreen'
import { toTectonicTechniqueId } from '@/tectonic/utils/techniques.utils'

export default function TectonicTechniqueRoute() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <FeatureGate flag="tectonic" fallback={<Redirect href="/" />}>
      <TechniqueScreen technique={toTectonicTechniqueId(id)} onBack={() => router.back()} />
    </FeatureGate>
  )
}
