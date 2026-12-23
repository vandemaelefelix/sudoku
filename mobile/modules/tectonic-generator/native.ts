import { requireNativeModule } from 'expo'

export const native = requireNativeModule<{ ping(n: number): Promise<number> }>('TectonicGenerator')
