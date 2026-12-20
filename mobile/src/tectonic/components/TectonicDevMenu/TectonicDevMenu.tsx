import { Text, View } from 'react-native'
import { DevMenuSheet, DevSwitchRow } from '@/gameKit/components/DevMenuSheet'
import type { TectonicDevInfo } from '@/tectonic/utils/devInfo'
import { styles } from './TectonicDevMenu.styles'

type TectonicDevMenuProps = {
  visible: boolean
  onClose(): void
  info: TectonicDevInfo
  /** The confidence of each edge, in the order of the scan. */
  edgeConfidences: readonly number[]
  showConfidence: boolean
  onShowConfidence(on: boolean): void
}

function Section({ title, lines }: { title: string; lines: readonly string[] }) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>{title}</Text>
      {lines.length === 0 ? (
        <Text style={styles.line}>none</Text>
      ) : (
        lines.map((line) => (
          <Text key={line} style={styles.line}>
            {line}
          </Text>
        ))
      )}
    </View>
  )
}

/**
 * The dev menu of the Tectonic correction screen. Development builds only: the screen renders it only under __DEV__.
 * The scan keeps no confidence per cell and no photo (SUD-02), so the menu has no threshold slider, no cell tags and no Save.
 */
export function TectonicDevMenu({
  visible,
  onClose,
  info,
  edgeConfidences,
  showConfidence,
  onShowConfidence,
}: TectonicDevMenuProps) {
  const weakest = edgeConfidences
    .map((value, edge) => ({ value, edge }))
    .sort((a, b) => a.value - b.value)
    .slice(0, 5)
    .map(({ value, edge }) => `edge ${edge}: ${Math.round(value * 100)}`)
  return (
    <DevMenuSheet visible={visible} onClose={onClose} saveState="idle" saveCaption="">
      <Section title="Read" lines={[`confidence ${Math.round(info.confidence * 100)}`, ...info.timings]} />
      <Section title="Attempts" lines={info.attempts} />
      <Section title="Warnings" lines={info.warnings} />
      <Section title="Weakest edges" lines={weakest} />
      <View>
        <DevSwitchRow
          label="Show confidence"
          sub="Show the confidence of each edge on the board"
          value={showConfidence}
          onChange={onShowConfidence}
        />
      </View>
    </DevMenuSheet>
  )
}
