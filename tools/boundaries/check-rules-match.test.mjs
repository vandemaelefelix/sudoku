import assert from 'node:assert/strict'
import { test } from 'node:test'
import { unmatchedPatterns } from './check-rules-match.mjs'

const sources = ['shared/core/src/common/a.ts', 'shared/core/src/sudoku/b.ts']

test('accepts patterns that match a module', () => {
  const rules = [
    { name: 'r', from: { path: '^shared/core/src/(sudoku|tectonic)/' }, to: { path: ['^shared/core/src/common/'] } },
  ]
  assert.deepEqual(unmatchedPatterns(rules, sources), [])
})

test('reports a pattern that matches nothing', () => {
  const rules = [{ name: 'r', from: { path: '^shared/kore/' }, to: { dependencyTypes: ['npm'] } }]
  assert.deepEqual(unmatchedPatterns(rules, sources), ['r from.path ^shared/kore/'])
})
