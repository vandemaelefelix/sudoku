import { readFileSync } from 'node:fs'
import { join } from 'node:path'

type Exports = {
  tectonic_generate(seed: number, rows: number, cols: number, level: number, maxRegionSize: number): number
  tectonic_free(text: number): void
  memory: { buffer: ArrayBuffer }
}

/** The `generate` of the native module, on the WebAssembly build of the same Rust code. */
export function loadGenerator(): (...request: Parameters<Exports['tectonic_generate']>) => string | null {
  const file = join(__dirname, '../../../shared/tectonic-generator/dist/tectonic_generator.wasm')
  const wasm = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(file)), {}).exports as unknown as Exports
  return (...request) => {
    const start = wasm.tectonic_generate(...request)
    if (start === 0) return null
    // The buffer is read after the call: the memory can grow during it.
    const bytes = new Uint8Array(wasm.memory.buffer, start)
    const text = Buffer.from(bytes.subarray(0, bytes.indexOf(0))).toString('utf8')
    wasm.tectonic_free(start)
    return text
  }
}
