import { useEffect, useMemo } from 'react'
import type { Frame } from 'react-native-vision-camera'
import { useResizer } from 'react-native-vision-camera-resizer'
import { createSynchronizable, scheduleOnRN } from 'react-native-worklets'
import type { Cv, Quad } from '@/scanner/tectonic/cv/cv'
import { chooseGrid, NO_CHOICE } from '@/scanner/chooseGrid'
import { estimateLattice, type LatticeEstimate } from './estimateLattice'
import { findGrids } from '@/scanner/findGrid'
import { findTectonicGrids, TECTONIC_FINDER } from './findTectonicGrids'
import { NO_LATTICE, showLattice, type ShownLattice, SWITCH_FRAMES, trackLattice } from './latticeTrack'
import { type GridDetection, turnHalf } from '@/scanner/quad'
import { devLog, devWarn, errorMessage } from '@/utils/log.utils'

// 9:16 is the upright shape of the HD 16:9 frames that useFrameOutput delivers by default.
export const DETECT_WIDTH = 360
export const DETECT_HEIGHT = 640
/**
 * The live lattice estimate runs on every frame of the first WARM_FRAMES of a lock, then on every LATTICE_STRIDE-th frame. The
 * tracker re-projects its last lattice in between.
 */
export const LATTICE_STRIDE = 8
const WARM_FRAMES = 2 * SWITCH_FRAMES
/** Estimates per cost line in the development log. */
const COST_LOG_EVERY = 90

/**
 * The grid that the aiming rule chose in this frame. switched: the rule moved to another grid in this frame. lattice: the tracked
 * live lattice estimate for quad (only with a Cv), or null (the dots sit on the outline).
 */
export type TrackedGrid = GridDetection & { switched: boolean; lattice?: ShownLattice | null }

/**
 * A worklet for the frame processor. It does not dispose the Frame. The caller owns it. It keeps the state of the aiming rule
 * (chooseGrid) between frames, so it expects the frames in order.
 */
export type GridDetector = (frame: Frame) => TrackedGrid | null

type CostStats = { n: number; sum: number; max: number }
const NO_COST: CostStats = { n: 0, sum: 0, max: 0 }

function logLatticeCost(n: number, mean: number, max: number) {
  devLog(
    'scanner',
    `lattice ${n} estimates, mean ${mean.toFixed(1)} ms, max ${max.toFixed(1)} ms, stride ${LATTICE_STRIDE}`,
  )
}

function logLatticeError(message: string) {
  devWarn('scanner', `the live lattice failed: ${message}`)
}

/**
 * The estimate in the upright frame. The resized pixels of a sideways frame are upside down (see below), so it runs on the turned
 * quad and its crossings are turned back: (1-x, 1-y), and the point order reversed so row-major still starts at quad[0].
 */
function estimateUpright(cv: Cv, pixels: Uint8Array, width: number, height: number, quad: Quad, sideways: boolean) {
  'worklet'
  const img = { data: pixels, width, height, channels: 3 as const }
  const estimate = estimateLattice(cv, img, sideways ? turnHalf(quad) : quad)
  if (estimate === null || !sideways) return estimate
  const src = estimate.crossings
  const n = src.length / 2
  const crossings = new Float32Array(src.length)
  for (let i = 0; i < n; i++) {
    const j = n - 1 - i
    crossings[2 * i] = 1 - src[2 * j]!
    crossings[2 * i + 1] = 1 - src[2 * j + 1]!
  }
  const turned: LatticeEstimate = { ...estimate, crossings }
  return turned
}

/**
 * Undefined while the frame resizer loads, and when it fails to load. cv: the CV adapter for the live lattice estimate (fastOpencv
 * on device); without it no estimate runs.
 */
export function useGridDetector(cv?: Cv): GridDetector | undefined {
  // The resizer turns the frame on the GPU. 'stretch' keeps the whole frame, so 0..1 covers it all.
  const { resizer, error } = useResizer({
    width: DETECT_WIDTH,
    height: DETECT_HEIGHT,
    channelOrder: 'rgb',
    dataType: 'uint8',
    scaleMode: 'stretch',
    pixelLayout: 'interleaved',
  })

  useEffect(() => {
    if (error != null) devWarn('scanner', `the frame resizer failed: ${error.message}`)
  }, [error])

  return useMemo(() => {
    if (resizer == null) return undefined
    // The chooser state stays on the camera thread. No corner goes through the JS thread. A new detector starts a new track.
    const choice = createSynchronizable(NO_CHOICE)
    const lattice = createSynchronizable(NO_LATTICE)
    const frameCount = createSynchronizable(0)
    const cost = createSynchronizable(NO_COST)
    const warned = createSynchronizable(false)
    return (frame: Frame) => {
      'worklet'
      const resized = resizer.resize(frame)
      try {
        const pixels = new Uint8Array(resized.getPixelBuffer())
        const found =
          cv == null
            ? findGrids(pixels, resized.width, resized.height)
            : findTectonicGrids(cv, pixels, resized.width, resized.height, TECTONIC_FINDER)
        // The resizer 5.2.3 turns a 'left' or 'right' frame the wrong way, so its image is upside down.
        // Every portrait frame on the iPhone is 'left'. Turning the 4 corners back costs less than fixing pixels.
        const sideways = frame.orientation === 'left' || frame.orientation === 'right'
        const grids = sideways ? found.map((grid) => ({ quad: turnHalf(grid.quad), score: grid.score })) : found
        const aspect = sideways ? frame.height / frame.width : frame.width / frame.height
        const chosen = chooseGrid(choice.getBlocking(), grids, frame.timestamp, aspect)
        choice.setBlocking(chosen.state)
        if (chosen.grid == null) {
          if (cv != null) {
            lattice.setBlocking(NO_LATTICE)
            frameCount.setBlocking(0)
          }
          return null
        }
        const tracked: TrackedGrid = { quad: chosen.grid.quad, score: chosen.grid.score, switched: chosen.switched }
        if (cv != null) {
          const quad = chosen.grid.quad
          const count = frameCount.getBlocking() + 1
          frameCount.setBlocking(count)
          let shown: ShownLattice | null
          if (chosen.switched) {
            lattice.setBlocking(NO_LATTICE)
            frameCount.setBlocking(0)
            shown = null
          } else if (count <= WARM_FRAMES || count % LATTICE_STRIDE === 0) {
            const started = Date.now()
            let estimate: LatticeEstimate | null = null
            try {
              estimate = estimateUpright(cv, pixels, resized.width, resized.height, quad, sideways)
            } catch (failure) {
              // A failing estimate must not cost the outline: log once, the dots stay on the outline.
              if (!warned.getBlocking()) {
                warned.setBlocking(true)
                scheduleOnRN(logLatticeError, errorMessage(failure))
              }
            }
            const next = trackLattice(lattice.getBlocking(), estimate, quad)
            lattice.setBlocking(next.track)
            shown = next.shown
            const ms = Date.now() - started
            const stats = cost.getBlocking()
            const sum = { n: stats.n + 1, sum: stats.sum + ms, max: Math.max(stats.max, ms) }
            if (sum.n >= COST_LOG_EVERY) {
              scheduleOnRN(logLatticeCost, sum.n, sum.sum / sum.n, sum.max)
              cost.setBlocking(NO_COST)
            } else cost.setBlocking(sum)
          } else {
            shown = showLattice(lattice.getBlocking(), quad)
          }
          tracked.lattice = shown
        }
        return tracked
      } finally {
        resized.dispose()
      }
    }
    // oxlint-disable-next-line react/memo-dependencies -- the worklet captures cv, and the rule cannot see a worklet capture.
  }, [resizer, cv])
}
