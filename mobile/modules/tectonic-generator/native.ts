import { requireNativeModule } from 'expo'

export const native = requireNativeModule<{
  /** The JSON of the Rust code, or null when it gives no puzzle. `level` is 0 to 3. */
  generate(seed: number, rows: number, cols: number, level: number, maxRegionSize: number): Promise<string | null>
}>('TectonicGenerator')
