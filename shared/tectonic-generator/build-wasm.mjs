import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
execFileSync('cargo', ['build', '--release', '--lib', '--locked', '--target', 'wasm32-unknown-unknown'], {
  cwd: root,
  stdio: 'inherit',
})
mkdirSync(`${root}dist`, { recursive: true })
copyFileSync(
  `${root}target/wasm32-unknown-unknown/release/tectonic_generator.wasm`,
  `${root}dist/tectonic_generator.wasm`,
)
