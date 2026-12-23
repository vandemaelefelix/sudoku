import { TECTONIC_TINT_COUNT } from '@sudoku/core'
import { ASSIST_SHADE_OPACITY } from '@/tectonic/constants/assists.constants'
import { contrastRatio } from './contrast.utils'
import { mixHex } from './opart/opart.colour.utils'
import type { Theme } from './theme.types'
import { COLOUR_THEMES, THEMES, THEME_NAMES } from '@/theme/themes/registry'

type Pair = [label: string, foreground: (t: Theme) => string, background: (t: Theme) => string]

/** Every text colour on every fill it is drawn on. Notes never sit on the same-number fill: only empty cells hold notes. */
const TEXT_PAIRS: Pair[] = [
  ['text on background', (t) => t.colors.text, (t) => t.colors.background],
  ['text on surface', (t) => t.colors.text, (t) => t.colors.surface],
  ['muted on background', (t) => t.colors.textMuted, (t) => t.colors.background],
  ['muted on surface', (t) => t.colors.textMuted, (t) => t.colors.surface],
  ['accent on background', (t) => t.colors.accent, (t) => t.colors.background],
  ['accent on surface', (t) => t.colors.accent, (t) => t.colors.surface],
  ['accent on accent soft', (t) => t.colors.accent, (t) => t.colors.accentSoft],
  ['on-accent on accent', (t) => t.colors.onAccent, (t) => t.colors.accent],
  ['warning text on warning surface', (t) => t.colors.warningText, (t) => t.colors.warningSurface],
  ['danger on surface', (t) => t.colors.danger, (t) => t.colors.surface],
  ['danger on danger surface', (t) => t.colors.danger, (t) => t.colors.dangerSurface],
  ['conflict on conflict fill', (t) => t.components.cell.conflict, (t) => t.components.cell.conflictFill],
  ...(['fill', 'peer', 'same', 'selected'] as const).flatMap((fill): Pair[] => [
    [`given on ${fill}`, (t) => t.components.cell.given, (t) => t.components.cell[fill]],
    [`entry on ${fill}`, (t) => t.components.cell.entry, (t) => t.components.cell[fill]],
  ]),
  ...(['fill', 'peer', 'selected', 'hintFocusFill', 'hintPatternFill'] as const).map((fill): Pair => [
    `note on ${fill}`,
    (t) => t.components.cell.note,
    (t) => t.components.cell[fill],
  ]),
  // A hint fill lies under the digits of its cell. A support digit sits on the focus fill, or on the plain fill below it.
  ...(['given', 'entry', 'hintSupport'] as const).flatMap((digit) =>
    (['fill', 'hintFocusFill', 'hintPatternFill'] as const).map((fill): Pair => [
      `${digit} on ${fill}`,
      (t) => t.components.cell[digit],
      (t) => t.components.cell[fill],
    ]),
  ),
  // The selection tile (ADR-026): a given and the notes of the selected cell.
  ['given on the selection tile', (t) => t.components.cell.given, (t) => t.components.cell.selectedTile],
  ['note on the selection tile', (t) => t.components.cell.selectedNote, (t) => t.components.cell.selectedTile],
  // A segmented control and a tab bar draw their selected cell with the fill of the selected grid cell.
  ['accent label on the selected cell', (t) => t.colors.accent, (t) => t.components.cell.selected],
  ['muted label on a segment', (t) => t.colors.textMuted, (t) => t.colors.surface],
  [
    'primary button text on the primary button',
    (t) => t.components.button.onPrimary,
    (t) => t.components.button.primary,
  ],
  ['text on the second button', (t) => t.colors.text, (t) => t.components.button.second],
  ['text on the panel', (t) => t.colors.text, (t) => t.components.panel.fill],
  ['muted on the panel', (t) => t.colors.textMuted, (t) => t.components.panel.fill],
  ['warning text on the panel', (t) => t.colors.warningText, (t) => t.components.panel.fill],
  ['danger on the panel', (t) => t.colors.danger, (t) => t.components.panel.fill],
  ['text on a pad key', (t) => t.colors.text, (t) => t.components.panel.key],
  ['muted on a pad key', (t) => t.colors.textMuted, (t) => t.components.panel.key],
  ['key digit on key', (t) => t.components.key.digit, (t) => t.components.key.fill],
  ['key note digit on key', (t) => t.components.key.noteDigit, (t) => t.components.key.fill],
  ['finish card text on its lightest stop', (t) => t.components.finishCard.text, (t) => t.components.finishCard.bottom],
  [
    'finish card muted text on its lightest stop',
    (t) => t.components.finishCard.textMuted,
    (t) => t.components.finishCard.bottom,
  ],
  ['finish card given on its middle stop', (t) => t.components.finishCard.given, (t) => t.components.finishCard.middle],
  ['finish card entry on its middle stop', (t) => t.components.finishCard.entry, (t) => t.components.finishCard.middle],
  [
    'finish card badge text on the badge',
    (t) => t.components.finishCard.badgeText,
    (t) => t.components.finishCard.badge,
  ],
]

/** The smallest contrast ratio between two neighbouring hint fills. */
const HINT_FILL_STEP = 1.08

const ALL_THEMES = [...THEME_NAMES.map((name) => THEMES[name]), ...THEME_NAMES.map((name) => COLOUR_THEMES[name])]

/** The colour of a stripe of the hatch over the conflict fill. The Light themes have no hatch: the fill alone. */
function hatchStripe(t: Theme): string {
  const { conflictFill, conflictHatch } = t.components.cell
  return conflictHatch === null ? conflictFill : mixHex(conflictFill, conflictHatch.color, conflictHatch.opacity)
}

/**
 * A typed and a wrong digit on the selection tile. A cell digit is large text (23 pt), so WCAG AA asks 3 : 1. A tile that
 * stands clearly above the same-number shade cannot keep these at 4.5 : 1 in these palettes (ADR-026, amendment of
 * 2026-10-22). The given and the notes keep 4.5 : 1 above.
 */
const LARGE_DIGIT_PAIRS: Pair[] = [
  ['entry on the selection tile', (t) => t.components.cell.entry, (t) => t.components.cell.selectedTile],
  ['wrong digit on the selection tile', (t) => t.components.cell.conflict, (t) => t.components.cell.selectedTile],
]

/** The smallest contrast ratio between the selection tile and an assist shade, so the tile stands out. */
const TILE_STEP = 1.3

/** Shapes that carry meaning need 3 : 1 (WCAG 1.4.11): the thumb of a toggle against its track, the ring of a cell against its fill. */
const SHAPE_PAIRS: Pair[] = [
  ['thumb of a toggle that is on, on its track', (t) => t.components.switch.thumbOn, (t) => t.components.switch.on],
  ['thumb of a toggle that is off, on its track', (t) => t.components.switch.thumbOff, (t) => t.components.switch.off],
  // The worst case of the hatch: a white digit over a stripe, which is the stripe colour laid over the conflict fill.
  ['conflict digit on a stripe of the hatch', (t) => t.components.cell.conflict, hatchStripe],
  ['selection ring on the selected cell', (t) => t.components.cell.ring, (t) => t.components.cell.selected],
  ['filled rung dot of the hint card on its surface', (t) => t.colors.accent, (t) => t.colors.surface],
  // A struck note can lie on a plain cell, in a focus unit or on a pattern cell.
  ...(['fill', 'hintFocusFill', 'hintPatternFill'] as const).map((fill): Pair => [
    `hintStrike on ${fill}`,
    (t) => t.components.cell.hintStrike,
    (t) => t.components.cell[fill],
  ]),
  // The ghost is a cell digit, so large text: 3 : 1. It is drawn at its opacity over the target fill.
  [
    'ghost digit on the target fill',
    (t) => mixHex(t.components.cell.hintTargetFill, t.components.cell.hintGhost, t.components.cell.hintGhostOpacity),
    (t) => t.components.cell.hintTargetFill,
  ],
  // The Tectonic board fills its hint target as a selection.
  [
    'ghost digit on the selection tile',
    (t) => mixHex(t.components.cell.selectedTile, t.components.cell.hintGhost, t.components.cell.hintGhostOpacity),
    (t) => t.components.cell.selectedTile,
  ],
]

/**
 * The smallest contrast ratio between two tints, so a player tells two regions apart by the tint as well as by the
 * border. Light cannot reach 1.08 : 1: the muted note on the strongest tint of Forest is 4.68 : 1, and a stronger tint
 * would break the 4.5 : 1 of the note. Colour has more room.
 */
const TINT_STEP = { light: 1.05, colour: 1.1 }

describe.each(ALL_THEMES)('$name $appearance', (theme) => {
  describe('region tints (TF-84, TF-85)', () => {
    const tints = theme.components.cell.regionTints

    it('has as many tints as the colouring function can use', () => {
      expect(tints).toHaveLength(TECTONIC_TINT_COUNT)
    })

    it.each(['given', 'entry', 'note', 'selectedNote'] as const)(
      'keeps the %s digit at 4.5 : 1 on every tint',
      (role) => {
        for (const tint of tints) expect(contrastRatio(theme.components.cell[role], tint)).toBeGreaterThanOrEqual(4.5)
      },
    )

    it('keeps the wrong digit at 3 : 1 on every tint', () => {
      for (const tint of tints) expect(contrastRatio(theme.components.cell.conflict, tint)).toBeGreaterThanOrEqual(3)
    })

    it('keeps the selection ring at 3 : 1 on every tint, and the selection tile apart from every tint', () => {
      for (const tint of tints) {
        expect(contrastRatio(theme.components.cell.ring, tint)).toBeGreaterThanOrEqual(3)
        expect(contrastRatio(theme.components.cell.selectedTile, tint)).toBeGreaterThanOrEqual(1.15)
      }
    })

    // An assist shade lies over the tint at ASSIST_SHADE_OPACITY (TF-21). Notes never sit on the same-number shade.
    it.each([
      ['peer', ['given', 'entry', 'note']],
      ['same', ['given', 'entry']],
    ] as const)('keeps the digits at 4.5 : 1 on every tint under the %s shade', (shade, roles) => {
      for (const tint of tints) {
        const shaded = mixHex(tint, theme.components.cell[shade], ASSIST_SHADE_OPACITY)
        for (const role of roles) expect(contrastRatio(theme.components.cell[role], shaded)).toBeGreaterThanOrEqual(4.5)
      }
    })

    it('keeps every two tints apart', () => {
      tints.forEach((tint, i) => {
        for (const other of tints.slice(i + 1))
          expect(contrastRatio(tint, other)).toBeGreaterThanOrEqual(TINT_STEP[theme.appearance])
      })
    })
  })

  it.each(TEXT_PAIRS)('%s meets WCAG AA (4.5 : 1)', (_label, foreground, background) => {
    expect(contrastRatio(foreground(theme), background(theme))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(SHAPE_PAIRS)('%s meets 3 : 1', (_label, foreground, background) => {
    expect(contrastRatio(foreground(theme), background(theme))).toBeGreaterThanOrEqual(3)
  })

  it.each(LARGE_DIGIT_PAIRS)('%s meets 3 : 1 for large text', (_label, foreground, background) => {
    expect(contrastRatio(foreground(theme), background(theme))).toBeGreaterThanOrEqual(3)
  })

  it('keeps the selection tile clearly above the peer and same-number shades, and apart from the hint fills', () => {
    const { selectedTile, peer, same, hintFocusFill, hintPatternFill, hintTargetFill } = theme.components.cell
    expect(contrastRatio(selectedTile, peer)).toBeGreaterThanOrEqual(TILE_STEP)
    expect(contrastRatio(selectedTile, same)).toBeGreaterThanOrEqual(TILE_STEP)
    for (const hint of [hintFocusFill, hintPatternFill, hintTargetFill]) expect(selectedTile).not.toBe(hint)
  })

  // The hint fills are lightness steps (ADR-032, amendment of 2026-10-22), so a step must not depend on the hue alone.
  it('keeps the hint fills apart: plain, focus, pattern, target', () => {
    const { fill, hintFocusFill, hintPatternFill, hintTargetFill } = theme.components.cell
    const steps = [fill, hintFocusFill, hintPatternFill, hintTargetFill]
    for (let step = 1; step < steps.length; step++) {
      expect(contrastRatio(steps[step - 1] ?? '', steps[step] ?? '')).toBeGreaterThanOrEqual(HINT_FILL_STEP)
    }
  })
})

describe('the six themes', () => {
  it('are three colourways in two appearances', () => {
    expect(ALL_THEMES).toHaveLength(6)
    expect(ALL_THEMES.map((theme) => `${theme.name}/${theme.appearance}`)).toEqual([
      'cobalt/light',
      'forest/light',
      'bordeaux/light',
      'cobalt/colour',
      'forest/colour',
      'bordeaux/colour',
    ])
  })

  it('recolour the region tints when the colourway or the appearance changes (TF-83)', () => {
    const sets = ALL_THEMES.map((theme) => theme.components.cell.regionTints.join())
    expect(new Set(sets).size).toBe(ALL_THEMES.length)
  })

  it('keep the conflict amber and the check ring apart in Colour', () => {
    for (const theme of Object.values(COLOUR_THEMES)) {
      expect(theme.components.cell.conflictFill).not.toBe(theme.components.checkRing.color)
    }
  })

  it('draw Light content on a white page and Colour content on the accent', () => {
    for (const theme of Object.values(THEMES)) expect(theme.colors.background).toBe('#ffffff')
    for (const theme of Object.values(COLOUR_THEMES)) {
      expect(theme.colors.background).not.toBe('#ffffff')
      expect(theme.colors.text).toBe('#ffffff')
    }
  })
})
