import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const EXPECTED = ['easy', 'medium', 'hard', 'expert']

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')

function words(text) {
  return [...text.matchAll(/[a-z]+/g)].map((match) => match[0])
}

// Returns the level names that the first match of `pattern` holds. Group 1 is the list.
function levelsIn(path, pattern) {
  const found = pattern.exec(read(path))
  assert.ok(found, `${path}: the level list was not found. Did the code around it change?`)
  return words(found[1])
}

function expectLevels(place, actual) {
  assert.deepEqual(
    actual,
    EXPECTED,
    `Level list drift in ${place}: found [${actual.join(', ')}], expected [${EXPECTED.join(', ')}] in this order`,
  )
}

test('level.ts holds the four levels in the Level type and in LEVELS', () => {
  const file = 'shared/core/src/common/level.ts'
  expectLevels(`${file} (type Level)`, levelsIn(file, /type Level = ([^\n]+)/))
  expectLevels(`${file} (LEVELS)`, levelsIn(file, /LEVELS: readonly Level\[\] = \[([^\]]+)\]/))
})

test('both SQL CHECKs in migrations.ts read the LEVELS constant', () => {
  const file = 'mobile/src/storage/migrations.ts'
  expectLevels(`${file} (const LEVELS)`, levelsIn(file, /const LEVELS = "\(([^)]+)\)"/))
  const checks = read(file).match(/level TEXT NOT NULL CHECK \(level IN [^)]*\)\)?/g) ?? []
  // The tables game_in_progress and game_history, and the rebuilt game_history.
  assert.equal(checks.length, 3, `${file}: expected 3 level CHECKs, found ${checks.length}`)
  for (const check of checks) {
    assert.ok(check.includes('${LEVELS}'), `${file}: a SQL CHECK holds its own level list instead of LEVELS: ${check}`)
  }
})

test('levelSchema in the sync contract holds the four levels', () => {
  const file = 'shared/sync-contract/src/historyEntry.ts'
  expectLevels(file, levelsIn(file, /levelSchema = z\.enum\(\[([^\]]+)\]\)/))
})

test('the storage types hold the four levels', () => {
  const file = 'mobile/src/storage/storage.types.ts'
  expectLevels(file, levelsIn(file, /type Level = ([^\n]+)/))
})

test('openapi.yaml holds the four levels in the Level schema', () => {
  const file = 'backend/api/openapi.yaml'
  expectLevels(file, levelsIn(file, /\n {4}Level:\n {6}type: string\n {6}enum: \[([^\]]+)\]/))
})

test('the end-to-end flow levels.yaml holds the four levels', () => {
  const file = 'mobile/e2e/levels.yaml'
  expectLevels(file, levelsIn(file, /output\.levels = \[([^\]]+)\]/))
})

test('describeStats.testkit.ts expects the four levels from byLevel', () => {
  const file = 'mobile/src/storage/contract/describeStats.testkit.ts'
  expectLevels(file, levelsIn(file, /Object\.keys\(levels\)\)\.toEqual\(\[([^\]]+)\]\)/))
})
