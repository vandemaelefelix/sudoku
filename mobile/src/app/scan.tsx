import { useHomeGame } from '@/preferences/hooks/useHomeGame'
import { ScanFlow } from '@/scan/screens/ScanFlow'
import { TectonicScanScreen } from '@/scan/screens/TectonicScanScreen'

export default function ScanRoute() {
  const { game } = useHomeGame()
  return game === 'tectonic' ? <TectonicScanScreen /> : <ScanFlow />
}
