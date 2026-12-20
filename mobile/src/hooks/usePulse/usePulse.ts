import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { UnistylesRuntime } from 'react-native-unistyles'
import { GRID_CELLS, type Game } from '@sudoku/core'
import { NO_PULSE } from '@/constants/pulse.constants'
import { useSystemReduceMotion } from '@/hooks/useSystemReduceMotion'
import {
  delaysForCells,
  pulseDelays,
  pulseDuration,
  pulseLook,
  type CellPulseTrigger,
  type PulseLook,
  type PulseMove,
} from '@/utils/pulse.utils'

export type { CellPulseTrigger }

/** delays: one per cell in ms, or NO_PULSE. elapsed: ms since the move of the last pulse. look: the theme tokens of that pulse. */
export type Pulse = {
  delays: SharedValue<readonly number[]>
  elapsed: SharedValue<number>
  look: SharedValue<PulseLook>
}

const STILL: readonly number[] = Array.from({ length: GRID_CELLS }, () => NO_PULSE)

/**
 * Starts a pulse for each move that completes something. The pulse runs on the UI thread and renders nothing.
 * It follows Reduce Motion live. Turning it on stops a running pulse.
 */
export function usePulse(board: Game, move: PulseMove | null): Pulse {
  const delays = useSharedValue<readonly number[]>(STILL)
  const elapsed = useSharedValue(0)
  const look = useSharedValue<PulseLook>(pulseLook(UnistylesRuntime.getTheme()))
  const stop = useCallback(() => {
    cancelAnimation(elapsed)
    delays.set(STILL)
  }, [delays, elapsed])
  const reduceMotion = useSystemReduceMotion(stop)
  // A select changes the board but keeps the move. A grid that mounts late must not replay the move before it.
  const pulsedMove = useRef(move?.id ?? 0)
  useEffect(() => {
    if (move === null || move.id === pulsedMove.current) return
    pulsedMove.current = move.id
    if (reduceMotion.current) return
    // Read at the start of each pulse: a theme switch renders no grid, so no hook could pass the new theme here.
    const nextLook = pulseLook(UnistylesRuntime.getTheme())
    const next = pulseDelays(board, move, nextLook.stepMs)
    if (next === null) return
    const end = pulseDuration(next, nextLook)
    cancelAnimation(elapsed)
    elapsed.set(0)
    look.set(nextLook)
    delays.set(next)
    // Linear time: each cell applies its own delay and curve. Never: this hook already follows Reduce Motion live.
    elapsed.set(withTiming(end, { duration: end, easing: Easing.linear, reduceMotion: ReduceMotion.Never }))
  }, [board, move, reduceMotion, delays, elapsed, look])
  return useMemo(() => ({ delays, elapsed, look }), [delays, elapsed, look])
}

/**
 * Starts a radial wave + digit pop pulse for any grid size (rows x cols) when trigger.id changes.
 * Runs on the UI thread and cancels live when Reduce Motion turns on.
 */
export function useCellPulse(cellCount: number, cols: number, trigger: CellPulseTrigger | null): Pulse {
  const still = useMemo<readonly number[]>(() => Array.from({ length: cellCount }, () => NO_PULSE), [cellCount])
  const delays = useSharedValue<readonly number[]>(still)
  const elapsed = useSharedValue(0)
  const look = useSharedValue<PulseLook>(pulseLook(UnistylesRuntime.getTheme()))
  const stop = useCallback(() => {
    cancelAnimation(elapsed)
    delays.set(still)
  }, [delays, elapsed, still])
  const reduceMotion = useSystemReduceMotion(stop)
  const pulsedId = useRef(trigger?.id ?? 0)
  useEffect(() => {
    if (trigger === null || trigger.id === pulsedId.current) return
    pulsedId.current = trigger.id
    if (reduceMotion.current || trigger.cells.length === 0) return
    const nextLook = pulseLook(UnistylesRuntime.getTheme())
    const next = delaysForCells(cellCount, cols, trigger.origin, trigger.cells, nextLook.stepMs)
    const end = pulseDuration(next, nextLook)
    cancelAnimation(elapsed)
    elapsed.set(0)
    look.set(nextLook)
    delays.set(next)
    elapsed.set(withTiming(end, { duration: end, easing: Easing.linear, reduceMotion: ReduceMotion.Never }))
  }, [cellCount, cols, trigger, reduceMotion, delays, elapsed, look])
  return useMemo(() => ({ delays, elapsed, look }), [delays, elapsed, look])
}
