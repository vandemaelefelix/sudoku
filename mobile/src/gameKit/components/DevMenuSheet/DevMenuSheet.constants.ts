/** The label of the Save button, by state. */
export const SAVE_TEXT = {
  idle: 'Save corrections',
  saving: 'Saving…',
  saved: 'Saved ✓',
  failed: 'Not saved. Try again',
} as const

export type SaveState = keyof typeof SAVE_TEXT

/** Points: the side padding of the content of the sheet. It equals theme.space.xl. */
export const SHEET_PADDING = 24
