/**
 * What the scan tells the dev menu of the Tectonic correction screen. Plain text, so the game does not import the scanner (SUD-03).
 * confidence: 0..1, of the whole read. attempts, timings and warnings: one line each, as the scan log prints them.
 */
export type TectonicDevInfo = {
  confidence: number
  attempts: readonly string[]
  timings: readonly string[]
  warnings: readonly string[]
}
