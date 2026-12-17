import { useMemo, useState } from 'react'
import { Text, View, type LayoutChangeEvent } from 'react-native'
import type { TectonicPuzzle } from '@sudoku/core'
import { PanelButton } from '@/components/PanelButton'
import { ScreenHeader } from '@/components/ScreenHeader'
import { ThemeStatusBar } from '@/components/ThemeStatusBar'
import { useIntl } from '@/i18n/hooks/useIntl'
import { CorrectionGrid } from '@/tectonic/components/CorrectionGrid'
import { CorrectionPad } from '@/tectonic/components/CorrectionPad'
import { cellSizeIn } from '@/tectonic/utils/boardSize.utils'
import {
  checkDraft,
  type Draft,
  draftFromScan,
  layoutOfDraft,
  puzzleFromDraft,
  setDigit,
  setGiven,
  toggleWall,
  type ScanData,
} from '@/tectonic/utils/correction.utils'
import type { TectonicPlayBlock } from '@/tectonic/utils/play.utils'
import { styles } from './CorrectionScreen.styles'

const ISSUES = {
  big: { testID: 'tectonic-correct-big', id: 'tectonic.correct.issue.big' },
  loose: { testID: 'tectonic-correct-loose', id: 'tectonic.correct.issue.loose' },
  digit: { testID: 'tectonic-correct-digit', id: 'tectonic.correct.issue.digit' },
} as const

const BLOCKS = {
  conflict: 'tectonic.block.conflict',
  full: 'tectonic.block.full',
  none: 'tectonic.block.none',
  several: 'tectonic.block.several',
} as const satisfies Record<TectonicPlayBlock, string>

type CorrectionScreenProps = {
  /** The scan, as plain data. A failed scan with measured walls works too: the player adds the digits. */
  scan: ScanData
  onBack(): void
  /**
   * The player continues with a valid layout. entries: the digits of the player, one per cell, 0 for none.
   * It resolves to the reason when the puzzle cannot start. The screen shows the reason until the next edit.
   */
  onDone(result: { puzzle: TectonicPuzzle; entries: number[] }): Promise<TectonicPlayBlock | null> | void
}

/**
 * The player fixes a Tectonic scan before play: the digits, given or mine, and the walls (TF-49, TF-50). The screen reads
 * the scan only. Nothing leaves the device (SUD-02).
 */
export function CorrectionScreen({ scan, onBack, onDone }: CorrectionScreenProps) {
  const intl = useIntl()
  const [draft, setDraft] = useState(() => draftFromScan(scan))
  const [selected, setSelected] = useState<number | null>(null)
  const [block, setBlock] = useState<TectonicPlayBlock | null>(null)
  const [checking, setChecking] = useState(false)
  const [space, setSpace] = useState({ width: 0, height: 0 })
  const layout = useMemo(() => layoutOfDraft(draft), [draft])
  const issues = useMemo(() => checkDraft(draft), [draft])
  const clean = issues.bigRegions.length + issues.looseWalls.length + issues.badDigits.length === 0
  const measure = ({ nativeEvent }: LayoutChangeEvent) => setSpace(nativeEvent.layout)
  const cellSize = cellSizeIn(space.width, space.height, layout)
  const regionSize = selected === null ? 0 : layout.regions[layout.regionOf[selected]!]!.length

  const edit = (change: (old: Draft) => Draft) => {
    setBlock(null)
    setDraft(change)
  }
  const next = async () => {
    const result = puzzleFromDraft(draft)
    if (!clean || !result.ok || checking) return
    setChecking(true)
    try {
      setBlock((await onDone(result)) ?? null)
    } finally {
      setChecking(false)
    }
  }
  const messages = [
    issues.bigRegions.length > 0 && ISSUES.big,
    issues.looseWalls.length > 0 && ISSUES.loose,
    issues.badDigits.length > 0 && ISSUES.digit,
  ].filter((issue) => issue !== false)

  return (
    <>
      <ThemeStatusBar />
      <View testID="tectonic-correct-screen" style={styles.screen}>
        <ScreenHeader title={intl.formatMessage({ id: 'tectonic.correct.title' })} onBack={onBack} />
        <Text style={styles.help}>{intl.formatMessage({ id: 'tectonic.correct.help' })}</Text>
        <View testID="tectonic-correct-board" style={styles.board} onLayout={measure}>
          {cellSize > 0 && (
            <CorrectionGrid
              draft={draft}
              layout={layout}
              issues={issues}
              selected={selected}
              cellSize={cellSize}
              onSelect={setSelected}
              onToggleWall={(edge) => edit((old) => toggleWall(old, edge))}
            />
          )}
        </View>
        {messages.map(({ testID, id }) => (
          <Text key={id} testID={testID} accessibilityRole="alert" style={styles.issue}>
            {intl.formatMessage({ id })}
          </Text>
        ))}
        {block !== null && (
          <Text testID={`tectonic-correct-block-${block}`} accessibilityRole="alert" style={styles.issue}>
            {intl.formatMessage({ id: BLOCKS[block] })}
          </Text>
        )}
        {selected !== null && (
          <CorrectionPad
            max={regionSize}
            digit={draft.digits[selected]!}
            given={draft.given[selected]!}
            onDigit={(digit) => edit((old) => setDigit(old, selected, digit))}
            onGiven={(given) => edit((old) => setGiven(old, selected, given))}
          />
        )}
        <PanelButton
          testID="tectonic-correct-continue"
          kind="primary"
          label={intl.formatMessage({ id: checking ? 'tectonic.correct.checking' : 'tectonic.correct.continue' })}
          disabled={!clean || checking}
          onPress={next}
        />
      </View>
    </>
  )
}
