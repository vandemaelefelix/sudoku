import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { useMemo, useState, type ReactNode } from 'react'
import { Text, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { GAME_TYPES, TECTONIC_SIZES, type GameType } from '@sudoku/core'
import { CardRow } from '@/components/CardRow'
import { Screen } from '@/components/Screen'
import { SegmentedControl } from '@/components/SegmentedControl'
import { ScreenHeader } from '@/components/ScreenHeader'
import { Toggle } from '@/components/Toggle'
import { useHomeGame } from '@/preferences/hooks/useHomeGame'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { DayStrip } from '@/stats/components/DayStrip'
import { LevelDetail } from '@/stats/components/LevelDetail'
import { LevelTable } from '@/stats/components/LevelTable'
import { LevelTabs } from '@/stats/components/LevelTabs'
import { StatRow } from '@/stats/components/StatRow'
import { StatSection } from '@/stats/components/StatSection'
import { ResetStats } from '@/stats/components/ResetStats'
import { StatsCard } from '@/stats/components/StatsCard'
import type { StatsTab } from '@/stats/constants/stats.constants'
import { useIncludeScanned } from '@/stats/hooks/useIncludeScanned'
import { useStats, type StatsData } from '@/stats/hooks/useStats'
import { useIntl } from '@/i18n/hooks/useIntl'
import { SUDOKU, type GameKey } from '@/storage'
import { isDevelopmentVariant } from '@/utils/appVariant.utils'
import { styles } from './StatsScreen.styles'

type StatsScreenProps = {
  onBack(): void
  /** Shown at the bottom of the scroll content. The route gives it, so this folder never imports the sync. */
  footer?: ReactNode
  /** A new value reads the numbers again, for example after a sync wrote entries. */
  refreshKey?: number
}

function sizeIdOf(size: { rows: number; cols: number } | undefined): string {
  return size === undefined ? '' : `${size.rows}x${size.cols}`
}

function Overview({ data }: { data: StatsData }) {
  const intl = useIntl()
  const days = (count: number) => intl.formatMessage({ id: 'stats.days' }, { count })
  return (
    <>
      <LevelTable levels={data.levels} />
      <StatSection
        title={intl.formatMessage({ id: 'stats.streak.title' })}
        note={intl.formatMessage({ id: 'stats.streak.note' })}
      >
        <StatRow label={intl.formatMessage({ id: 'stats.streak.current' })} value={days(data.streak.current)} />
        <StatRow label={intl.formatMessage({ id: 'stats.streak.longest' })} value={days(data.streak.longest)} />
        <View style={styles.stripHeader}>
          <Text style={styles.stripTitle}>
            {intl.formatMessage({ id: 'stats.strip.title' }, { count: data.streak.recent.length })}
          </Text>
          <Text style={styles.stripNote}>{intl.formatMessage({ id: 'stats.strip.note' })}</Text>
        </View>
        <DayStrip days={data.streak.recent} />
      </StatSection>
    </>
  )
}

/** The card of all levels, then a tab bar: the overview of all levels, or the detail of one level. */
export function StatsScreen({ onBack, footer, refreshKey = 0 }: StatsScreenProps) {
  const { theme } = useUnistyles()
  const [tab, setTab] = useState<StatsTab>('all')
  // includeScanned also reaches the Tectonic side: the shared streak counts a scanned Sudoku win the same way on both sides (TF-78).
  // The screen opens on the game of the home slider. The switch here does not change the slider.
  const { game: homeGame } = useHomeGame()
  const [picked, setPicked] = useState<GameType | null>(null)
  const tectonicOn = useFeatureFlag('tectonic')
  const game = tectonicOn ? (picked ?? homeGame) : 'sudoku'
  const [sizeId, setSizeId] = useState(sizeIdOf(TECTONIC_SIZES[0]))
  const gameKey = useMemo<GameKey>(() => {
    const size = TECTONIC_SIZES.find((candidate) => sizeIdOf(candidate) === sizeId) ?? TECTONIC_SIZES[0]
    return game === 'sudoku' || size === undefined
      ? SUDOKU
      : { game: 'tectonic', size: { rows: size.rows, cols: size.cols } }
  }, [game, sizeId])
  const { includeScanned, setIncludeScanned } = useIncludeScanned()
  const haptics = useHaptics()
  const intl = useIntl()
  const title = intl.formatMessage({ id: 'stats.title' })
  const scannedLabel = intl.formatMessage({ id: 'stats.includeScanned.label' })
  const scannedDescription = intl.formatMessage({ id: 'stats.includeScanned.description' })
  // A reset changes the key, so the numbers load again.
  const [reloadKey, setReloadKey] = useState(0)
  const state = useStats(includeScanned, reloadKey + refreshKey, gameKey)
  // A theme with a title block shows a large title under the bar. The others put the title in the bar.
  const hasTitleBlock = theme.size.titleBlock > 0

  return (
    <Screen layout="flow">
      <ScreenHeader title={hasTitleBlock ? undefined : title} onBack={onBack} />
      {hasTitleBlock && (
        <View testID="title-block" style={styles.titleBlock}>
          <Text accessibilityRole="header" style={styles.display}>
            {title}
          </Text>
        </View>
      )}
      {state.status === 'failed' && (
        <Text style={styles.message}>{intl.formatMessage({ id: 'stats.loadFailed' })}</Text>
      )}
      {state.status === 'ready' && (
        <>
          <View style={styles.controls}>
            {tectonicOn && (
              <SegmentedControl
                testID="stats-game"
                kind="tabs"
                options={GAME_TYPES.map((value) => ({
                  value,
                  label: intl.formatMessage({ id: `game.name.${value}` }),
                }))}
                value={game}
                onChange={(next) => {
                  haptics.play('tick')
                  setPicked(next)
                }}
              />
            )}
            {game === 'tectonic' && (
              <SegmentedControl
                testID="tectonic-stats-size"
                kind="tabs"
                options={TECTONIC_SIZES.map((size) => ({
                  value: sizeIdOf(size),
                  label: intl.formatMessage({ id: 'tectonic.stats.size' }, { rows: size.rows, cols: size.cols }),
                }))}
                value={sizeId}
                onChange={(next) => {
                  haptics.play('tick')
                  setSizeId(next)
                }}
              />
            )}
          </View>
          <View style={styles.card}>
            <StatsCard winRate={state.data.overall.winRate} streak={state.data.streak.current} />
          </View>
          <LevelTabs
            value={tab}
            onChange={(next) => {
              haptics.play('tick')
              setTab(next)
            }}
          />
          {tab === 'all' ? (
            <Overview data={state.data} />
          ) : (
            <LevelDetail level={tab} summary={state.data.levels[tab]} times={state.data.times[tab]} />
          )}
          {game === 'sudoku' && (
            <View style={styles.settings}>
              <CardRow
                testID={`assist-row-${scannedLabel}`}
                label={scannedLabel}
                description={scannedDescription}
                trailing={
                  <Toggle
                    label={scannedLabel}
                    hint={scannedDescription}
                    value={includeScanned}
                    onChange={(on) => {
                      haptics.play('tick')
                      setIncludeScanned(on)
                    }}
                  />
                }
              />
            </View>
          )}
          {isDevelopmentVariant() && <ResetStats onReset={() => setReloadKey((key) => key + 1)} />}
        </>
      )}
      {footer}
    </Screen>
  )
}
