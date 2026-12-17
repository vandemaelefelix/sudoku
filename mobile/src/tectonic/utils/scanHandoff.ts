import type { TectonicPuzzle } from '@sudoku/core'
import type { ScanData } from './correction.utils'

/** A route cannot carry a scan in its parameters. The scan flow offers the scan here, then opens the correction route. The data stays in memory (SUD-02). */
let offered: ScanData | null = null
let corrected: { puzzle: TectonicPuzzle; entries: number[] } | null = null

export function offerScan(scan: ScanData | null): void {
  offered = scan
  corrected = null
}

/** The route drops the offered scan when the player leaves the screen. */
export function clearOfferedScan(): void {
  offered = null
}

export function offeredScan(): ScanData | null {
  return offered
}

/** The correction screen keeps the fixed scan here for the next step. */
export function keepCorrected(result: { puzzle: TectonicPuzzle; entries: number[] }): void {
  offered = null
  corrected = result
}

export function correctedScan(): { puzzle: TectonicPuzzle; entries: number[] } | null {
  return corrected
}
