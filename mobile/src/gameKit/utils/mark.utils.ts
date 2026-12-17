export type MarkKind = 'mistake' | 'hint' | 'undo'

export type Mark = { id: number; cell: number; kind: MarkKind }
