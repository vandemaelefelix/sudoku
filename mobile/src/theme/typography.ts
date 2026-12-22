import type { TypeRole } from './theme.types'

export type RoleFont = {
  fontFamily: string
  fontWeight: TypeRole['weight']
  textTransform?: 'uppercase'
  textShadowColor?: string
  textShadowOffset?: { width: number; height: number }
  textShadowRadius?: number
}

/** The family, weight, case and text shadow of a type role. The size stays with the caller: a grid digit scales with its cell. */
export function roleFont(role: TypeRole): RoleFont {
  const font: RoleFont = { fontFamily: role.family, fontWeight: role.weight }
  if (role.uppercase) font.textTransform = 'uppercase'
  if (role.textShadow == null) return font
  return {
    ...font,
    textShadowColor: role.textShadow.color,
    textShadowOffset: role.textShadow.offset,
    textShadowRadius: role.textShadow.radius,
  }
}

/** roleFont with the size and the letter spacing of the role, for text that does not scale. */
export function roleText(role: TypeRole): RoleFont & { fontSize: number; letterSpacing: number } {
  return { ...roleFont(role), fontSize: role.scale, letterSpacing: role.scale * role.tracking }
}

/** roleFont with the size of the role, for text that does not need the letter spacing. */
export function roleSized(role: TypeRole): RoleFont & { fontSize: number } {
  return { ...roleFont(role), fontSize: role.scale }
}

const DIGIT_CELL_SHARE = 0.55
const NOTE_CELL_SHARE = 0.26

/** Scales a cell digit with cellSize while capping at maxSize on large screens. */
export function fittedDigitSize(cellSize: number, maxSize: number): number {
  return Math.min(maxSize, Math.round(cellSize * DIGIT_CELL_SHARE))
}

/** Scales a cell note with cellSize while capping at maxSize on large screens. */
export function fittedNoteSize(cellSize: number, maxSize: number): number {
  return Math.min(maxSize, Math.round(cellSize * NOTE_CELL_SHARE))
}

/** Android-safe text metrics for cell digits: disables extra font padding and gives italic glyphs horizontal room. */
export function cellDigitMetrics(fontSize: number) {
  return {
    fontSize,
    lineHeight: Math.ceil(fontSize * 1.18),
    includeFontPadding: false,
    textAlignVertical: 'center' as const,
    textAlign: 'center' as const,
    paddingHorizontal: 2,
  }
}

/** Android-safe text metrics for 3x3 cell notes. */
export function cellNoteMetrics(fontSize: number) {
  return {
    fontSize,
    lineHeight: Math.ceil(fontSize * 1.15),
    includeFontPadding: false,
    textAlignVertical: 'center' as const,
    textAlign: 'center' as const,
  }
}
