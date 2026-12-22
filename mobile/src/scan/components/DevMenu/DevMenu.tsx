import { View, useWindowDimensions } from 'react-native'
import { DevMenuSheet, DevSwitchRow, SHEET_PADDING, type SaveState } from '@/gameKit/components/DevMenuSheet'
import { ScanInspector, ScanTabs } from '@/scan/components/ScanInspector'
import { ThresholdSlider } from '@/scan/components/ThresholdSlider'
import { THRESHOLD_RANGE } from '@/scan/constants/correction.constants'
import type { CaptureOk } from '@/scan/utils/captureResult.utils'
import type { InspectorView } from '@/scan/utils/inspector.utils'
import { VIEWER_HEIGHT } from './DevMenu.constants'
import { styles } from './DevMenu.styles'

type DevMenuProps = {
  visible: boolean
  onClose(): void
  result: CaptureOk
  view: InspectorView
  onView(view: InspectorView): void
  labelKinds: boolean
  onLabelKinds(on: boolean): void
  showConfidence: boolean
  onShowConfidence(on: boolean): void
  /** The ring threshold. It changes the rings at once and is not saved. */
  threshold: number
  onThreshold(value: number): void
  saveState: SaveState
  /** Saves the scan with the corrections on the phone (SUD-02). Without it, the sheet shows no Save button. */
  onSave?: (() => void) | undefined
}

/** The dev menu of the Sudoku correction screen. Development builds only: the screen renders it only under __DEV__. */
export function DevMenu({
  visible,
  onClose,
  result,
  view,
  onView,
  labelKinds,
  onLabelKinds,
  showConfidence,
  onShowConfidence,
  threshold,
  onThreshold,
  saveState,
  onSave,
}: DevMenuProps) {
  const { width } = useWindowDimensions()
  return (
    <DevMenuSheet
      visible={visible}
      onClose={onClose}
      saveState={saveState}
      onSave={onSave}
      saveCaption="Saves the photo, the 81 cells and the labels on this phone. Nothing leaves the device."
    >
      <ScanTabs view={view} onChange={onView} />
      <View style={styles.viewer}>
        <ScanInspector
          view={view}
          result={result}
          threshold={threshold}
          region={{ x: 0, y: 0, width: width - 2 * SHEET_PADDING, height: VIEWER_HEIGHT }}
        />
      </View>
      <View>
        <DevSwitchRow
          label="Label kinds"
          sub="Set printed, handwritten, notes or empty on a cell"
          value={labelKinds}
          onChange={onLabelKinds}
        />
        <DevSwitchRow
          label="Show confidence"
          sub="Show the kind and the confidence in each cell"
          value={showConfidence}
          onChange={onShowConfidence}
        />
      </View>
      <ThresholdSlider
        label="Ring threshold"
        value={threshold}
        min={THRESHOLD_RANGE.min}
        max={THRESHOLD_RANGE.max}
        onChange={onThreshold}
      />
    </DevMenuSheet>
  )
}
