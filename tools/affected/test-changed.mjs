// Runs the tests that the changes of this branch can break. CI still runs every test.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))

// A change to one of these can break any package.
const GLOBAL = /^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc|\.nvmrc|tsconfig\.base\.json|justfile)$/
const AGENT_NOTES = /(^|\/)(AGENTS|CLAUDE)\.md$/
// Jest can trace these through imports. Any other file in mobile/ needs the full run.
const TRACEABLE = /^mobile\/(src|test)\/.+\.tsx?$/
// This test reads the source tree from disk, so no import leads to it.
const SCANS_SOURCE = 'mobile/src/i18n/messages/catalogues.test.ts'

// Above this count, the command line gets too long for Windows.
const MAX_RELATED = 100

/** The app sources that jest.setup.ts loads, direct or through imports. Every app test depends on them. */
export function setupModules() {
  const found = new Set()
  const queue = ['mobile/jest.setup.ts']
  for (const file of queue) {
    const source = readFileSync(ROOT + file, 'utf8')
    // jest.mock paths do not match, because a mock does not load the module.
    for (const [, spec] of source.matchAll(
      /(?:\bfrom|\bimport|\brequire\(|\bimport\()\s*['"]((?:@\/|\.\.?\/)[^'"]+)['"]/g,
    )) {
      const path = spec.startsWith('@/') ? `mobile/src/${spec.slice(2)}` : posix.join(posix.dirname(file), spec)
      const target = ['', '.ts', '.tsx', '.ios.ts', '.ios.tsx', '/index.ts', '/index.tsx']
        .map((end) => path + end)
        .find((candidate) => /\.tsx?$/.test(candidate) && existsSync(ROOT + candidate))
      if (target && !found.has(target)) {
        found.add(target)
        queue.push(target)
      }
    }
  }
  return found
}

/**
 * changes: [{ status, path }] with the status letter of git and a path from the root.
 * ml says if pytest runs. mobile is 'all', 'none' or the files for jest --findRelatedTests.
 */
export function plan(changes) {
  const files = changes.filter(({ path }) => !AGENT_NOTES.test(path))
  const shared = files.some(({ path }) => GLOBAL.test(path) || path.startsWith('shared/'))
  const core = files.some(({ path }) => GLOBAL.test(path) || path.startsWith('shared/core/'))
  const ml = files.some(({ path }) => /^(ml|shared\/(fixtures|model-contract))\//.test(path))
  const mobile = files.filter(({ path }) => path.startsWith('mobile/'))
  const setup = setupModules()
  // A deleted or renamed file leaves no import for jest to follow.
  const untraceable = ({ status, path }) => status === 'D' || !TRACEABLE.test(path) || setup.has(path)
  if (shared || mobile.length > MAX_RELATED || mobile.some(untraceable)) return { core, ml, mobile: 'all' }
  if (mobile.length === 0) return { core, ml, mobile: 'none' }
  return { core, ml, mobile: [...mobile.map(({ path }) => path), SCANS_SOURCE] }
}

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean)

function changesSince(base) {
  const [from] = execFileSync('git', ['merge-base', base, 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).split('\n')
  // Without rename detection, a rename is a delete and an add.
  const fields = git('diff', '--name-status', '--no-renames', '-z', from)
  const tracked = []
  for (let i = 0; i < fields.length; i += 2) tracked.push({ status: fields[i], path: fields[i + 1] })
  const untracked = git('ls-files', '--others', '--exclude-standard', '-z').map((path) => ({ status: 'A', path }))
  return [...tracked, ...untracked]
}

const inShell = (command, cwd = ROOT) => spawnSync(command, { cwd, shell: true, stdio: 'inherit' }).status

function main(base) {
  const { core, ml, mobile } = plan(changesSince(base))
  // These take seconds, and some of them read files anywhere in the repository. So they always run.
  const steps = [['just test-tools'], ['pnpm -r --filter="!mobile" --filter="!@sudoku/core" test']]
  if (core) steps.push(['pnpm --filter @sudoku/core test'])
  if (ml) steps.push(['just test-ml'])
  if (mobile === 'all') steps.push(['pnpm --filter mobile test'])
  else if (mobile !== 'none') {
    // Through pnpm, which sets the module path that jest needs. Quotes keep the brackets of route files.
    const files = mobile.map((path) => `"${path.slice('mobile/'.length)}"`).join(' ')
    steps.push([`pnpm exec jest --findRelatedTests ${files}`, `${ROOT}mobile`])
  }

  console.log(
    `Base ${base}. core: ${core ? 'all' : 'none'}. ml: ${ml ? 'all' : 'none'}. mobile: ${Array.isArray(mobile) ? 'related' : mobile}.`,
  )
  let failed = false
  for (const [command, cwd] of steps) failed = inShell(command, cwd) !== 0 || failed
  process.exit(failed ? 1 : 0)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv[2] ?? 'origin/develop')
