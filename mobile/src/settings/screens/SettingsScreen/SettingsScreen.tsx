import { AccountSection } from '@/account/components/AccountSection'
import { FramedCard } from '@/components/FramedCard'
import { LinkRow } from '@/components/LinkRow'
import { Screen } from '@/components/Screen'
import { ScreenHeader } from '@/components/ScreenHeader'
import { SectionHeading } from '@/components/SectionHeading'
import { useAssists } from '@/sudoku/hooks/useAssists'
import { GameSwitch } from '@/components/GameSwitch'
import { AssistPreview as TectonicAssistPreview } from '@/tectonic/components/AssistPreview'
import { useTectonicAssists } from '@/tectonic/hooks/useTectonicAssists'
import { AssistPreview } from '@/settings/components/AssistPreview'
import { AppearancePicker } from '@/settings/components/AppearancePicker'
import { LanguagePicker } from '@/settings/components/LanguagePicker'
import { AssistRow } from '@/settings/components/AssistRow'
import { ScanningSection } from '@/settings/components/ScanningSection'
import { SettingsFooter } from '@/settings/components/SettingsFooter'
import { ThemePicker } from '@/settings/components/ThemePicker'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { useThemePreference } from '@/settings/hooks/useThemePreference'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useShownGame } from '@/preferences/hooks/useShownGame'
import { useLanguage } from '@/i18n/hooks/useLanguage'
import { ASSIST_ROWS, TECTONIC_ASSIST_ROWS } from './SettingsScreen.constants'

type SettingsScreenProps = { onBack(): void; onSignIn(): void; onTechniques(): void }

/**
 * The assists, the haptics switch, the colourway and the appearance. Each change applies at once, ticks and is saved.
 * The scanning switch comes before the account section, which is there in a build with a Clerk key. The footer shows the version and the ID.
 */
export function SettingsScreen({ onBack, onSignIn, onTechniques }: SettingsScreenProps) {
  const { assists, setAssist } = useAssists()
  const tectonic = useTectonicAssists()
  const { preference, appearance, choose, chooseAppearance } = useThemePreference()
  const haptics = useHaptics()
  const { game, setGame } = useShownGame()
  const language = useLanguage()
  const intl = useIntl()
  // play runs after the change, so turning haptics on ticks and turning them off is silent.
  const switchHaptics = (on: boolean) => {
    haptics.setOn(on)
    haptics.play('tick')
  }
  return (
    <Screen>
      <ScreenHeader title={intl.formatMessage({ id: 'settings.title' })} onBack={onBack} />
      <SectionHeading
        title={intl.formatMessage({ id: 'settings.assists.title' })}
        hint={intl.formatMessage({
          id: game === 'tectonic' ? 'settings.tectonicAssists.hint' : 'settings.assists.hint',
        })}
      >
        <GameSwitch testID="assist-game" value={game} onChange={setGame} />
      </SectionHeading>
      {game === 'tectonic' ? (
        <FramedCard testID="tectonic-assist-card">
          <TectonicAssistPreview />
          {TECTONIC_ASSIST_ROWS.map(({ name, label, description }) => (
            <AssistRow
              key={name}
              testID={`tectonic-assist-row-${name}`}
              toggleTestID={`tectonic-assist-${name}`}
              label={intl.formatMessage({ id: label })}
              description={intl.formatMessage({ id: description })}
              value={tectonic.assists[name]}
              onChange={(on) => {
                haptics.play('tick')
                tectonic.setAssist(name, on)
              }}
            />
          ))}
        </FramedCard>
      ) : (
        <FramedCard testID="assist-card">
          <AssistPreview />
          {ASSIST_ROWS.map(({ name, label, description }) => (
            <AssistRow
              key={name}
              label={intl.formatMessage({ id: label })}
              description={intl.formatMessage({ id: description })}
              value={assists[name]}
              onChange={(on) => {
                haptics.play('tick')
                setAssist(name, on)
              }}
            />
          ))}
        </FramedCard>
      )}
      <SectionHeading title={intl.formatMessage({ id: 'settings.theme.title' })}>
        <ThemePicker
          value={preference}
          onChange={(next) => {
            haptics.play('tick')
            choose(next)
          }}
        />
      </SectionHeading>
      <SectionHeading title={intl.formatMessage({ id: 'settings.appearance.title' })}>
        <AppearancePicker
          value={appearance}
          onChange={(next) => {
            haptics.play('tick')
            chooseAppearance(next)
          }}
        />
      </SectionHeading>
      <SectionHeading title={intl.formatMessage({ id: 'settings.language.title' })}>
        <LanguagePicker
          value={language.choice}
          onChange={(next) => {
            haptics.play('tick')
            language.choose(next)
          }}
        />
      </SectionHeading>
      <SectionHeading title={intl.formatMessage({ id: 'settings.feedback.title' })} />
      <FramedCard>
        <AssistRow
          label={intl.formatMessage({ id: 'settings.haptics.label' })}
          description={intl.formatMessage({ id: 'settings.haptics.description' })}
          value={haptics.on}
          onChange={switchHaptics}
        />
      </FramedCard>
      <SectionHeading title={intl.formatMessage({ id: 'settings.learn.title' })} />
      <FramedCard>
        <LinkRow
          label={intl.formatMessage({ id: 'techniques.title' })}
          description={intl.formatMessage({ id: 'settings.learn.techniques' })}
          onPress={onTechniques}
        />
      </FramedCard>
      <ScanningSection />
      <AccountSection onSignIn={onSignIn} />
      <SettingsFooter />
    </Screen>
  )
}
