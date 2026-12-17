import type { ScanData } from './correction.utils'

/** A route cannot carry a scan in its parameters. The scan flow offers the scan here, then opens the correction route. The data stays in memory (SUD-02). */
let offered: ScanData | null = null

export function offerScan(scan: ScanData | null): void {
  offered = scan
}

/** The route drops the offered scan when the game starts or the player leaves the screen. */
export function clearOfferedScan(): void {
  offered = null
}

export function offeredScan(): ScanData | null {
  return offered
}
