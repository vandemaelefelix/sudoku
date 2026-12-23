import { useRouter } from 'expo-router'
import { TechniqueList } from '@/tectonic/components/TechniqueList'
import { TechniquesScreen } from '@/techniques/screens/TechniquesScreen'

export default function TechniquesRoute() {
  const router = useRouter()
  return (
    <TechniquesScreen
      onBack={() => router.back()}
      onOpen={(technique) => router.push({ pathname: '/techniques/[technique]', params: { technique } })}
      tectonicList={
        <TechniqueList onOpen={(id) => router.push({ pathname: '/tectonic/techniques/[id]', params: { id } })} />
      }
    />
  )
}
