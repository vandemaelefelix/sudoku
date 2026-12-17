export type MoveHapticInput = {
  kind: 'number' | 'note' | 'erase' | 'undo' | 'hint' | 'clear'
  mistake: boolean
  completedGrid: boolean
  completedUnitOrDigit: boolean
}
