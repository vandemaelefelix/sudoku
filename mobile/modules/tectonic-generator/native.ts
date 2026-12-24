import { requireNativeModule } from 'expo'

type TectonicModule = {
  /** The JSON of the Rust code, or null when it gives no puzzle. `level` is 0 to 3. */
  generate(seed: number, rows: number, cols: number, level: number, maxRegionSize: number): Promise<string | null>
}

export const native: TectonicModule = {
  // The lookup waits for the call: a build without the module then fails the generation only, not the app start.
  generate: async (...request) => requireNativeModule<TectonicModule>('TectonicGenerator').generate(...request),
}
