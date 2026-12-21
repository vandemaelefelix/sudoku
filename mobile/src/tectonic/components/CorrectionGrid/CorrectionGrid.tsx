import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { colourTectonicRegions, TECTONIC_TINT_COUNT, type TectonicLayout } from '@sudoku/core'
import { useIntl } from '@/i18n/hooks/useIntl'
import { BoardGrid } from '@/gameKit/components/BoardGrid'
import { BoardLines } from '@/gameKit/components/BoardLines'
import { boardEdges, tectonicBoard } from '@/gameKit/utils/boardModel.utils'
import { TECTONIC_LOOK } from '@/tectonic/constants/board.constants'
import { CorrectionDigits } from '@/tectonic/components/CorrectionDigits'
import { EDGE_HIT, LOW_EDGE_CONFIDENCE, NO_TINT } from '@/tectonic/constants/correction.constants'
import { cellLabel } from '@/tectonic/utils/cellLabel.utils'
import type { CellView } from '@/tectonic/utils/cell.utils'
import type { Draft, DraftIssues } from '@/tectonic/utils/correction.utils'
import type { Reveal } from '@/tectonic/utils/reveal.utils'
import { styles } from './CorrectionGrid.styles'

// The check rings keep the IDs of the correction screen.
const RING_IDS = { ring: 'tectonic-correct-check' }

type CorrectionGridProps = {
  draft: Draft
  layout: TectonicLayout
  issues: DraftIssues
  selected: number | null
  /** The edge in the panel, which the grid highlights. */
  focusEdge?: number | null | undefined
  /** The edges of the suggested fix, which the grid highlights like the edge in the panel. */
  suggested?: readonly number[] | undefined
  /** The solution digit of each cell while Solve shows it. The grid draws it in the empty cells. */
  solution?: readonly number[] | null | undefined
  /** The dev menu shows the confidence of each edge, in the order of the scan, as a small number on the edge. Null for none. */
  edgeConfidences?: readonly number[] | null | undefined
  /** The side of a cell in points. */
  cellSize: number
  onSelect(cell: number): void
  onSelectEdge(edge: number): void
  /** The scan transition reveals the board. Undefined in the review, when everything shows. */
  reveal?: Reveal | undefined
  /** Runs once, after the cells and the edge targets have mounted. The scan transition waits for it, so no part of the board appears late. */
  onReady?: (() => void) | undefined
}

/** One animated opacity for a whole layer: the edge targets. */
function TintFade({
  reveal,
  children,
  fill = false,
}: {
  reveal: Reveal | undefined
  children: ReactNode
  fill?: boolean
}) {
  const fade = useAnimatedStyle(() => ({ opacity: reveal ? reveal.tintAt() : 1 }))
  return (
    <Animated.View pointerEvents={fill ? 'box-none' : 'auto'} style={[fill && StyleSheet.absoluteFill, fade]}>
      {children}
    </Animated.View>
  )
}

/** The tints, in rows under the walls. They fade in after the walls have been drawn. */
function Tints({
  layout,
  tints,
  cellSize,
  reveal,
}: {
  layout: TectonicLayout
  tints: readonly number[]
  cellSize: number
  reveal: Reveal | undefined
}) {
  const fade = useAnimatedStyle(() => ({ opacity: reveal ? reveal.tintAt() : 1 }))
  return (
    <Animated.View testID="tectonic-correct-tints" style={[styles.tints, fade]}>
      {Array.from({ length: layout.rows }, (_row, row) => (
        <View key={row} style={styles.tintRow}>
          {Array.from({ length: layout.cols }, (_col, col) => (
            <View key={col} style={styles.tint(cellSize, tints[layout.regionOf[row * layout.cols + col]!]!)} />
          ))}
        </View>
      ))}
    </Animated.View>
  )
}

/**
 * The cells of the scan, with a touch target on each edge between two cells. A tap on an edge selects it. The scan
 * marks the cells and edges that it is not sure of with a dashed ring (TF-49, TF-50).
 */
export function CorrectionGrid({
  draft,
  layout,
  issues,
  selected,
  focusEdge = null,
  suggested,
  solution = null,
  edgeConfidences = null,
  cellSize,
  onSelect,
  onSelectEdge,
  reveal,
  onReady,
}: CorrectionGridProps) {
  const intl = useIntl()
  const { theme } = useUnistyles()
  const outer = theme.shape.gridLine.outer
  const tints = useMemo(() => colourTectonicRegions(layout, TECTONIC_TINT_COUNT), [layout])
  const wrong = useMemo(() => new Set(issues.badDigits), [issues.badDigits])
  const unsure = useMemo(() => new Set(draft.unsureCells), [draft.unsureCells])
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
        tint: NO_TINT,
        check: unsure.has(cell) ? 'unsure' : 'none',
      })),
    [draft, wrong, unsure, selected],
  )
  const model = useMemo(() => tectonicBoard(layout), [layout])
  const edges = useMemo(() => boardEdges(model), [model])
  // The correction grid draws the digits in a layer of its own, so they can sweep in apart from the tints.
  const shown = useMemo(
    () =>
      views.map((view, cell) => ({
        ...view,
        digit: 0,
        solutionDigit: solution === null || view.digit !== 0 ? 0 : (solution[cell] ?? 0),
      })),
    [views, solution],
  )
  // The label names the digit, which the cells themselves do not draw.
  const label = useCallback((cell: number) => cellLabel(intl, layout, cell, views[cell]!), [intl, layout, views])
  // The edge targets are about 100 views. They mount one tick after the cells, so the cells commit first.
  const [edgesReady, setEdgesReady] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setEdgesReady(true), 0)
    return () => clearTimeout(id)
  }, [])
  const told = useRef(false)
  useEffect(() => {
    if (!edgesReady || told.current) return
    told.current = true
    onReady?.()
  }, [edgesReady, onReady])
  const hit = Math.min(EDGE_HIT, cellSize)
  const width = 2 * outer + layout.cols * cellSize
  const height = 2 * outer + layout.rows * cellSize
  return (
    <View testID="tectonic-correct-grid" style={[styles.board, { width, height }]}>
      <Tints layout={layout} tints={tints} cellSize={cellSize} reveal={reveal} />
      <BoardGrid
        model={model}
        edges={edges}
        views={shown}
        width={width}
        look={TECTONIC_LOOK}
        label={label}
        onSelect={onSelect}
        testIDPrefix="tectonic-cell"
        ids={RING_IDS}
        reveal={reveal}
        testID="tectonic-grid"
        bare
      />
      <BoardLines board={draft} width={width} height={height} reveal={reveal} />
      <CorrectionDigits views={views} cols={draft.cols} cellSize={cellSize} outer={outer} reveal={reveal} />
      <TintFade reveal={reveal} fill>
        {edgesReady &&
          draft.edges.map(({ r, c, down }, k) => {
            const thick = draft.thick[k]!
            const unsureEdge = draft.unsureEdges.includes(k)
            const loose = issues.looseWalls.includes(k)
            const id = `tectonic.correct.edge.${thick ? 'wall' : 'line'}${down ? 'Below' : 'Right'}` as const
            const place = { row: r + 1, column: c + 1 }
            return (
              <Pressable
                key={`${r}-${c}-${down}`}
                testID={`tectonic-correct-edge-${k}`}
                accessibilityRole="button"
                accessibilityLabel={intl.formatMessage({ id }, place)}
                accessibilityHint={unsureEdge ? intl.formatMessage({ id: 'tectonic.correct.edge.unsure' }) : undefined}
                onPress={() => onSelectEdge(k)}
                style={[
                  styles.edge,
                  unsureEdge && styles.unsure,
                  (focusEdge === k || suggested?.includes(k)) && styles.focus,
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
              >
                {edgeConfidences !== null && (
                  <Text
                    testID={`tectonic-correct-edge-confidence-${k}`}
                    style={[styles.confidence, (edgeConfidences[k] ?? 1) < LOW_EDGE_CONFIDENCE && styles.confidenceLow]}
                  >
                    {Math.round((edgeConfidences[k] ?? 1) * 100)}
                  </Text>
                )}
              </Pressable>
            )
          })}
      </TintFade>
    </View>
  )
}
