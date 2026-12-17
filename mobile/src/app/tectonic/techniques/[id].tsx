import { useLocalSearchParams, useRouter } from 'expo-router'
import { TechniqueScreen } from '@/tectonic/screens/TechniqueScreen'
import { toTectonicTechniqueId } from '@/tectonic/utils/techniques.utils'

export default function TectonicTechniqueRoute() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  return <TechniqueScreen technique={toTectonicTechniqueId(id)} onBack={() => router.back()} />
}
