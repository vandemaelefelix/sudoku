import { useRouter } from 'expo-router'
import { TechniquesScreen } from '@/tectonic/screens/TechniquesScreen'

export default function TectonicTechniquesRoute() {
  const router = useRouter()
  return (
    <TechniquesScreen
      onBack={() => router.back()}
      onOpen={(id) => router.push({ pathname: '/tectonic/techniques/[id]', params: { id } })}
    />
  )
}
