import { readFileSync } from 'node:fs'
import { join } from 'node:path'

type Exports = { tectonic_ping(n: number): number; memory: { buffer: ArrayBuffer } }

export function loadGenerator(): Exports {
  const file = join(__dirname, '../../../shared/tectonic-generator/dist/tectonic_generator.wasm')
  return new WebAssembly.Instance(new WebAssembly.Module(readFileSync(file)), {}).exports as unknown as Exports
}
