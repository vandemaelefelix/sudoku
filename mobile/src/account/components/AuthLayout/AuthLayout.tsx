import type { ReactNode } from 'react'
import { Screen } from '@/components/Screen'
import { ScreenHeader } from '@/components/ScreenHeader'

type AuthLayoutProps = { title: string; onBack(): void; children: ReactNode }

/** The page of a sign-in screen. It scrolls, so the keyboard never covers the focused field. */
export function AuthLayout({ title, onBack, children }: AuthLayoutProps) {
  return (
    <Screen keyboardAware>
      <ScreenHeader title={title} onBack={onBack} />
      {children}
    </Screen>
  )
}
