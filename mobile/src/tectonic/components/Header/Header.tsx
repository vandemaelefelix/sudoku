import { Header as SharedHeader } from '@/gameKit/components/Header'
import { MistakeDots } from './MistakeDots'
import { TimerPill } from './TimerPill'

type HeaderProps = { onBack(): void }

export function Header({ onBack }: HeaderProps) {
  return <SharedHeader onBack={onBack} backTestID="tectonic-back" timer={<TimerPill />} mistakes={<MistakeDots />} />
}
