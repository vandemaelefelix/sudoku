import { Header as SharedHeader } from '@/gameKit/components/Header'
import { MistakeDots } from '@/sudoku/components/MistakeDots'
import { TimerPill } from '@/sudoku/components/TimerPill'

type HeaderProps = { onBack(): void }

export function Header({ onBack }: HeaderProps) {
  return <SharedHeader onBack={onBack} timer={<TimerPill />} mistakes={<MistakeDots />} />
}
