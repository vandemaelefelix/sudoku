import { useMemo } from 'react'
import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicLayout } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'
import { CellRows } from '@/tectonic/components/Grid'
import { EDGE_HIT } from '@/tectonic/constants/correction.constants'
import { cellLabel } from '@/tectonic/utils/cellLabel.utils'
import type { CellView, Edge } from '@/tectonic/utils/cell.utils'
import { cellEdges, type Draft, type DraftIssues } from '@/tectonic/utils/correction.utils'
import { styles } from './CorrectionGrid.styles'

type CorrectionGridProps = {
  draft: Draft
  layout: TectonicLayout
  issues: DraftIssues
  selected: number | null
  /** The side of a cell in points. */
  cellSize: number
  onSelect(cell: number): void
  onToggleWall(edge: number): void
}

function edgeOf(edges: readonly boolean[], k: number): Edge {
  return k === -1 ? 'none' : edges[k] ? 'wall' : 'line'
}

/**
 * The cells of the scan, with a touch target on each edge between two cells. A tap on an edge toggles its wall. The scan
 * marks the cells and edges that it is not sure of with a dashed ring (TF-49, TF-50).
 */
export function CorrectionGrid({
  draft,
  layout,
  issues,
  selected,
  cellSize,
  onSelect,
  onToggleWall,
}: CorrectionGridProps) {
  const intl = useIntl()
  const { theme } = useUnistyles()
  const outer = theme.shape.gridLine.outer
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  const links = useMemo(() => cellEdges(draft), [draft])
  const wrong = useMemo(() => new Set(issues.badDigits), [issues.badDigits])
  const views = useMemo(
    () =>
      draft.digits.map((digit, cell): CellView => ({
        digit,
        digitStyle: draft.given[cell] ? 'given' : wrong.has(cell) ? 'wrong' : 'entry',
        notes: '',
        fill: wrong.has(cell) ? 'conflict' : 'plain',
        selected: selected === cell,
        shade: 'none',
        hintFill: 'none',
        tint: tints[layout.regionOf[cell]!]!,
        right: edgeOf(draft.thick, links.right[cell]!),
        bottom: edgeOf(draft.thick, links.bottom[cell]!),
      })),
    [draft, wrong, selected, tints, layout, links],
  )
  const hit = Math.min(EDGE_HIT, cellSize)
  return (
    <View testID="tectonic-correct-grid" style={styles.board}>
      <CellRows
        layout={layout}
        views={views}
        cellSize={cellSize}
        label={(cell, view) => cellLabel(intl, layout, cell, view)}
        onSelect={onSelect}
      />
      {draft.unsureCells.map((cell) => (
        <View
          key={cell}
          testID={`tectonic-correct-check-${cell}`}
          style={[
            styles.ring,
            {
              left: outer + (cell % draft.cols) * cellSize + 2,
              top: outer + Math.floor(cell / draft.cols) * cellSize + 2,
              width: cellSize - 4,
              height: cellSize - 4,
            },
          ]}
        />
      ))}
      {draft.edges.map(({ r, c, down }, k) => {
        const thick = draft.thick[k]!
        const unsure = draft.unsureEdges.includes(k)
        const loose = issues.looseWalls.includes(k)
        const id = `tectonic.correct.edge.${thick ? 'wall' : 'line'}${down ? 'Below' : 'Right'}` as const
        const place = { row: r + 1, column: c + 1 }
        return (
          <Pressable
            key={`${r}-${c}-${down}`}
            testID={`tectonic-correct-edge-${k}`}
            accessibilityRole="button"
            accessibilityLabel={intl.formatMessage({ id }, place)}
            accessibilityHint={unsure ? intl.formatMessage({ id: 'tectonic.correct.edge.unsure' }) : undefined}
            onPress={() => onToggleWall(k)}
            style={[
              styles.edge,
              unsure && styles.unsure,
              loose && styles.loose,
              down
                ? {
                    left: outer + c * cellSize + hit / 2,
                    top: outer + (r + 1) * cellSize - hit / 2,
                    width: cellSize - hit,
                    height: hit,
                  }
                : {
                    left: outer + (c + 1) * cellSize - hit / 2,
                    top: outer + r * cellSize + hit / 2,
                    width: hit,
                    height: cellSize - hit,
                  },
            ]}
          />
        )
      })}
    </View>
  )
}
