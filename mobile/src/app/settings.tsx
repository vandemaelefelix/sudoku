import { useRouter } from 'expo-router'
import { useHomeGame } from '@/preferences/hooks/useHomeGame'
import { SettingsScreen } from '@/settings/screens/SettingsScreen'

export default function SettingsRoute() {
  const router = useRouter()
  const { game } = useHomeGame()
  return (
    <SettingsScreen
      onBack={() => router.back()}
      onSignIn={() => router.push('/sign-in')}
      // The Learn list of the side that home shows.
      onTechniques={() => router.push(game === 'tectonic' ? '/tectonic/techniques' : '/techniques')}
    />
  )
}
