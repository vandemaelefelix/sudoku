/** The shades that help the player read the Tectonic grid (TF-21). The game-screen concept describes each one. */
export type TectonicAssists = {
  region: boolean
  neighbours: boolean
  sameNumbers: boolean
}

/** Every assist starts on, as in Sudoku. A player who wants a raw game turns them off. */
export const DEFAULT_TECTONIC_ASSISTS: TectonicAssists = { region: true, neighbours: true, sameNumbers: true }

export type TectonicAssistName = keyof TectonicAssists

/** The SettingsRepository key of the Tectonic assists. The value is the TectonicAssists object as JSON (ADR-012). The Sudoku key stays `game.assists` (TF-22). */
export const TECTONIC_ASSISTS_KEY = 'tectonic.assists'

/**
 * The share of the region tint that the assist shade hides. A shade lets the region tint show through, so a shaded cell
 * still shows its region. The contrast test checks the digits on the mixed colour.
 */
export const ASSIST_SHADE_OPACITY = 0.6
