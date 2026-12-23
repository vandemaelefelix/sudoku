import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { plan } from './test-changed.mjs'

const changed = (path, status = 'M') => plan([{ status, path }])

test('a change in the backend or in the docs skips core and the app', () => {
  assert.deepEqual(changed('backend/api/src/app.ts'), { core: false, ml: false, mobile: 'none' })
  assert.deepEqual(changed('mobile/AGENTS.md'), { core: false, ml: false, mobile: 'none' })
})

test('a change to app source runs the related tests and the test that scans the source', () => {
  const { core, mobile } = changed('mobile/src/app/_layout.tsx')
  assert.equal(core, false)
  assert.deepEqual(mobile, ['mobile/src/app/_layout.tsx', 'mobile/src/i18n/messages/catalogues.test.ts'])
  assert.ok(existsSync(new URL(`../../${mobile[1]}`, import.meta.url)))
})

test('a change that jest cannot trace runs every app test', () => {
  assert.equal(changed('mobile/src/i18n/messages/nl.words.md').mobile, 'all')
  assert.equal(changed('mobile/jest.setup.ts').mobile, 'all')
  assert.equal(changed('mobile/src/gone.ts', 'D').mobile, 'all')
  assert.equal(changed('shared/fixtures/preprocess/a.png').mobile, 'all')
})

test('a change to core or to a root config runs core and the app', () => {
  assert.deepEqual(changed('shared/core/src/common/random.ts'), { core: true, ml: false, mobile: 'all' })
  assert.deepEqual(changed('pnpm-lock.yaml'), { core: true, ml: false, mobile: 'all' })
})

test('a change to a module that the jest setup loads runs every app test', () => {
  assert.equal(changed('mobile/src/theme/unistyles.ts').mobile, 'all')
  assert.equal(changed('mobile/src/theme/themes/cobalt/cobalt.ts').mobile, 'all')
})

test('a change to ml or to a file that ml reads runs the ml tests', () => {
  assert.equal(changed('ml/pyproject.toml').ml, true)
  assert.equal(changed('shared/model-contract/contract.json').ml, true)
})

test('many app files run every app test, because the command line gets too long', () => {
  const many = Array.from({ length: 101 }, (_, i) => ({ status: 'M', path: `mobile/src/x${i}.ts` }))
  assert.equal(plan(many).mobile, 'all')
})
