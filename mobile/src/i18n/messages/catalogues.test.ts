import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'
import { CATALOGUES } from './index'
import { TECTONIC_HINT_MESSAGE_IDS, TECTONIC_HINT_TECHNIQUE_TEXT_KEYS } from '@sudoku/core'

/** The names of the arguments and tags of a message. A language may make a plain argument a plural, so the type does not count. */
function argumentsOf(elements: MessageFormatElement[], found = new Set<string>()): Set<string> {
  for (const element of elements) {
    if (element.type === TYPE.literal || element.type === TYPE.pound) continue
    found.add(element.value)
    if (element.type === TYPE.plural || element.type === TYPE.select) {
      for (const option of Object.values(element.options)) argumentsOf(option.value, found)
    }
    if (element.type === TYPE.tag) argumentsOf(element.children, found)
  }
  return found
}

const ids = Object.keys(CATALOGUES.en) as (keyof typeof CATALOGUES.en)[]

describe('the catalogues', () => {
  it.each(Object.keys(CATALOGUES))('parse as ICU messages in %s', (language) => {
    const catalogue = CATALOGUES[language as keyof typeof CATALOGUES]
    const broken = ids.filter((id) => {
      try {
        parse(catalogue[id])
        return false
      } catch {
        return true
      }
    })
    expect(broken).toEqual([])
  })

  it('give the Dutch message the same arguments and tags as the English one', () => {
    for (const id of ids) {
      const english = [...argumentsOf(parse(CATALOGUES.en[id]))].sort()
      const dutch = [...argumentsOf(parse(CATALOGUES.nl[id]))].sort()
      expect([id, dutch]).toEqual([id, english])
    }
  })

  it('have no empty message', () => {
    for (const catalogue of Object.values(CATALOGUES)) {
      for (const id of ids) expect([id, catalogue[id].trim().length > 0]).toEqual([id, true])
    }
  })
})

describe('the Tectonic hint texts', () => {
  const keys = [...TECTONIC_HINT_MESSAGE_IDS, ...TECTONIC_HINT_TECHNIQUE_TEXT_KEYS, 'tectonic.hint.part.region']

  it.each(Object.keys(CATALOGUES))(
    'exist in %s for every id of the core, with names and definitions (TF-30)',
    (language) => {
      const catalogue = CATALOGUES[language as keyof typeof CATALOGUES] as Record<string, string>
      expect(keys.filter((key) => typeof catalogue[key] !== 'string' || catalogue[key].trim() === '')).toEqual([])
    },
  )
})

const sources = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : []
  })

describe('the Tectonic texts (TF-86, TF-87)', () => {
  const root = join(__dirname, '../../tectonic')
  // Ids that the code builds at run time, or that sit outside the Tectonic folder, have no quoted literal to find.
  // Every quoted string of the Tectonic sources that is a catalogue id counts, and so does every id that names Tectonic.
  // level.expert comes from LEVEL_LABELS in the shared constants.
  const used = new Set<string>([...ids.filter((id) => /tectonic/i.test(id)), 'level.expert'])
  for (const file of sources(root)) {
    for (const match of readFileSync(file, 'utf8').matchAll(/'([A-Za-z0-9_.]+)'/g)) {
      if (ids.includes(match[1] as (typeof ids)[number])) used.add(match[1]!)
    }
  }
  // The same text in both languages is right for a name, a loanword or a message with only arguments.
  const sameInBothLanguages = new Set([
    'game.name.tectonic',
    'tectonic.hint.technique',
    'hint.title',
    'game.tool.hint',
    'level.expert',
    'cell.entry',
    'finish.hints',
    'tectonic.size.dimensions',
  ])

  it('have a text in en and nl', () => {
    for (const id of used) {
      for (const language of ['en', 'nl'] as const) {
        const text = (CATALOGUES[language] as Record<string, string>)[id]
        expect([language, id, typeof text === 'string' && text.trim().length > 0]).toEqual([language, id, true])
      }
    }
  })

  it('are translated into nl', () => {
    const same = [...used].filter(
      (id) =>
        (CATALOGUES.en as Record<string, string>)[id] === (CATALOGUES.nl as Record<string, string>)[id] &&
        !sameInBothLanguages.has(id),
    )
    expect(same).toEqual([])
  })
})

describe('the Dutch word list', () => {
  const words = readFileSync(join(__dirname, 'nl.words.md'), 'utf8')

  it.each(['nakedSingle', 'hiddenSingle', 'sharedNeighbour', 'nakedSubset', 'hiddenSubset', 'trialAndError'])(
    'has the Dutch name of the Tectonic technique %s',
    (technique) => {
      const name = CATALOGUES.nl[`tectonic.technique.${technique}.name` as (typeof ids)[number]]
      expect(words).toContain(name)
    },
  )
})
