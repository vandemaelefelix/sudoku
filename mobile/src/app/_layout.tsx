import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AccountProvider } from '@/account/components/AccountProvider'
import { ConfirmReplaceProvider } from '@/components/ConfirmReplace'
import { I18nProvider } from '@/i18n/components/I18nProvider'
import { ScanShareDrainer } from '@/scanShare/components/ScanShareDrainer'
import { ScanShareNotice } from '@/scanShare/components/ScanShareNotice'
import { SplashOverlay } from '@/splash/components/SplashOverlay'
import { SplashProvider } from '@/splash/components/SplashProvider'
import { SplashRouteReady } from '@/splash/components/SplashRouteReady'
import { GameStorageProvider } from '@/storage/components/GameStorageProvider'
import { SyncProvider } from '@/sync/components/SyncProvider'
import { ScreenShowLayout } from '@/theme/decorations/ScreenShow'
import { SystemAppearanceFollower } from '@/theme/system'
import { ThemeTransitionProvider } from '@/theme/transition'
import { isTectonicBenchOn, runTectonicBench } from '@/utils/tectonicBench.utils'

/**
 * Each screen draws its own themed header and background, so the stack shows no native header (ADR-016).
 * The theme cell wave is inside the splash and over the screens, so a theme switch draws over every screen (ADR-025).
 * The splash overlay is outside the storage provider: it draws at once, before the storage opens (ADR-024).
 * The account gives the owner of the games to every route (ADR-028). It never waits for Clerk.
 * The scan drainer sends the waiting scans (ADR-030). It needs the account for the token.
 * The sync provider is inside the storage provider. It renders the routes at once and syncs in the background.
 * Each screen gets its own events, so its Skia surfaces draw again when it shows again (ADR-025).
 * The language is outside everything else, so every text of the app comes from its catalogue (ADR-033).
 */
export default function RootLayout() {
  useEffect(() => {
    if (!isTectonicBenchOn()) return
    const timer = setTimeout(runTectonicBench, 3000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <I18nProvider>
        <SplashProvider>
          <ThemeTransitionProvider>
            <SystemAppearanceFollower />
            <AccountProvider>
              <GameStorageProvider>
                <SyncProvider>
                  <ConfirmReplaceProvider>
                    <ScanShareDrainer />
                    <ScanShareNotice />
                    <SplashRouteReady />
                    <Stack screenOptions={{ headerShown: false }} screenLayout={ScreenShowLayout} />
                  </ConfirmReplaceProvider>
                </SyncProvider>
              </GameStorageProvider>
            </AccountProvider>
          </ThemeTransitionProvider>
          <SplashOverlay />
        </SplashProvider>
      </I18nProvider>
    </GestureHandlerRootView>
  )
}
