import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { defaultTectonicMaxRegionSize, LEVELS, smallestTectonicMaxRegionSize } from '@sudoku/core'
import { BottomSheet } from '@/components/BottomSheet'
import { ReplaceQuestionHost } from '@/components/ConfirmReplace'
import { PanelButton } from '@/components/PanelButton'
import { SectionHeading } from '@/components/SectionHeading'
import { SegmentedControl } from '@/components/SegmentedControl'
import { LEVEL_LABELS } from '@/constants/level.constants'
import { BoardPreview } from '@/home/components/BoardPreview'
import { CUSTOM_SIDE_MAX, CUSTOM_SIDE_MIN } from '@/home/constants/customTectonic.constants'
import type { CustomTectonicSettings } from '@/home/utils/customTectonicSetting.utils'
import { useIntl } from '@/i18n/hooks/useIntl'
import { useHaptics } from '@/preferences/hooks/useHaptics'
import { REGION_SIZES } from './CustomSheet.constants'
import { SideStepper } from './SideStepper'
import { styles } from './CustomSheet.styles'

export type CustomDraft = {
  readonly rows: number
  readonly cols: number
  /** Null until the player picks a region size explicitly. Then the UI tracks the generator default (5, or 6 over 12). */
  readonly maxRegionChoice: number | null
  readonly level: CustomTectonicSettings['level']
}

type CustomSheetProps = {
  visible: boolean
  draft: CustomDraft
  error: string | null
  /** False when the loading grid takes over from the sheet. */
  animateClose?: boolean | undefined
  onChange(draft: CustomDraft): void
  onStart(settings: CustomTectonicSettings): void
  onClose(): void
}

function parseSide(text: string): number | null {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= CUSTOM_SIDE_MIN && value <= CUSTOM_SIDE_MAX ? value : null
}

/** Custom Tectonic puzzle sheet: the board preview, the rows and columns, the area size, the difficulty and Start. */
export function CustomSheet({ visible, draft, error, animateClose, onChange, onStart, onClose }: CustomSheetProps) {
  const intl = useIntl()
  const haptics = useHaptics()
  const [dragging, setDragging] = useState(false)
  const [editingSize, setEditingSize] = useState(false)
  const [rowsText, setRowsText] = useState(String(draft.rows))
  const [colsText, setColsText] = useState(String(draft.cols))
  const minRegionSize = smallestTectonicMaxRegionSize(draft.rows, draft.cols)
  // The draft keeps a choice of 4, so it returns when the player shrinks the grid again.
  const maxRegionSize = Math.max(
    draft.maxRegionChoice ?? defaultTectonicMaxRegionSize(draft.rows, draft.cols),
    minRegionSize,
  )
  const rowsInvalid = editingSize && parseSide(rowsText) === null
  const colsInvalid = editingSize && parseSide(colsText) === null
  const sizeInvalid = rowsInvalid || colsInvalid

  // Each step of a button or of the drag. The typed text follows.
  const resize = (rows: number, cols: number) => {
    onChange({ ...draft, rows, cols })
    setRowsText(String(rows))
    setColsText(String(cols))
  }

  const step = (rows: number, cols: number) => {
    haptics.play('tap')
    resize(rows, cols)
  }

  const submitSize = () => {
    if (!sizeInvalid) setEditingSize(false)
  }

  const openSizeEdit = () => {
    setRowsText(String(draft.rows))
    setColsText(String(draft.cols))
    setEditingSize(true)
  }

  const updateRowsText = (text: string) => {
    setRowsText(text)
    const parsed = parseSide(text)
    if (parsed !== null) onChange({ ...draft, rows: parsed })
  }

  const updateColsText = (text: string) => {
    setColsText(text)
    const parsed = parseSide(text)
    if (parsed !== null) onChange({ ...draft, cols: parsed })
  }

  const start = () => {
    if (sizeInvalid) return
    setEditingSize(false)
    // A close during a drag gets no end of the drag.
    setDragging(false)
    onStart({ rows: draft.rows, cols: draft.cols, maxRegionSize, level: draft.level })
  }

  const close = () => {
    setEditingSize(false)
    setDragging(false)
    onClose()
  }

  return (
    <BottomSheet
      visible={visible}
      animateClose={animateClose}
      title={intl.formatMessage({ id: 'tectonic.custom.title' })}
      testID="tectonic-custom-sheet"
      backdropTestID="tectonic-custom-backdrop"
      onClose={close}
    >
      <ReplaceQuestionHost />
      <ScrollView
        bounces={false}
        scrollEnabled={!dragging}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
      >
        <BoardPreview
          rows={draft.rows}
          cols={draft.cols}
          maxRegionSize={maxRegionSize}
          onResize={({ rows, cols }) => resize(rows, cols)}
          onDragChange={setDragging}
        />
        <View style={styles.sizeSection}>
          <View style={styles.sizeRow}>
            <SideStepper
              side="rows"
              value={draft.rows}
              text={editingSize ? rowsText : null}
              onStep={(rows) => step(rows, draft.cols)}
              onEdit={openSizeEdit}
              onText={updateRowsText}
              onSubmit={submitSize}
            />
            <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.times}>
              ×
            </Text>
            <SideStepper
              side="cols"
              value={draft.cols}
              text={editingSize ? colsText : null}
              onStep={(cols) => step(draft.rows, cols)}
              onEdit={openSizeEdit}
              onText={updateColsText}
              onSubmit={submitSize}
            />
          </View>
          {/* Always in the layout, so the sheet keeps its height when the error shows. */}
          <View
            accessibilityElementsHidden={!sizeInvalid}
            importantForAccessibility={sizeInvalid ? 'auto' : 'no-hide-descendants'}
            style={!sizeInvalid && styles.reserved}
          >
            <Text
              testID={sizeInvalid ? 'tectonic-custom-size-error' : undefined}
              accessibilityLiveRegion="polite"
              style={styles.sizeError}
            >
              {intl.formatMessage({ id: 'tectonic.custom.sizeError' }, { min: CUSTOM_SIDE_MIN, max: CUSTOM_SIDE_MAX })}
            </Text>
          </View>
        </View>
        {/* No wavy rule: this sheet belongs to Home (ADR-026). */}
        <SectionHeading title={intl.formatMessage({ id: 'tectonic.custom.regionTitle' })} rule={false}>
          <SegmentedControl
            testID="tectonic-custom-region"
            options={REGION_SIZES.map((size) => ({
              value: String(size),
              label: String(size),
              accessibilityLabel: intl.formatMessage({ id: 'tectonic.custom.regionOption' }, { count: size }),
              disabled: size < minRegionSize,
            }))}
            value={String(maxRegionSize)}
            onChange={(chosen) => {
              if (Number(chosen) !== maxRegionSize) haptics.play('tick')
              onChange({ ...draft, maxRegionChoice: Number(chosen) })
            }}
          />
        </SectionHeading>
        <SectionHeading title={intl.formatMessage({ id: 'tectonic.custom.difficultyTitle' })} rule={false}>
          <SegmentedControl
            testID="tectonic-custom-level"
            options={LEVELS.map((level) => ({ value: level, label: intl.formatMessage({ id: LEVEL_LABELS[level] }) }))}
            value={draft.level}
            onChange={(level) => {
              if (level !== draft.level) haptics.play('tick')
              onChange({ ...draft, level })
            }}
          />
        </SectionHeading>
        <View
          testID={error === null ? undefined : 'tectonic-custom-error'}
          accessibilityLiveRegion="polite"
          accessibilityElementsHidden={error === null}
          importantForAccessibility={error === null ? 'no-hide-descendants' : 'auto'}
          style={[styles.errorBox, error === null && styles.reserved]}
        >
          <Text style={styles.errorText}>{error ?? intl.formatMessage({ id: 'tectonic.custom.noGrid' })}</Text>
        </View>
        <PanelButton
          testID="tectonic-custom-start"
          label={intl.formatMessage({ id: 'tectonic.custom.start' })}
          kind="primary"
          disabled={sizeInvalid}
          onPress={start}
        />
        <PanelButton
          testID="tectonic-custom-cancel"
          label={intl.formatMessage({ id: 'common.cancel' })}
          kind="text"
          onPress={close}
        />
      </ScrollView>
    </BottomSheet>
  )
}
