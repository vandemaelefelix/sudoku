import { native } from './native'

export function ping(n: number): Promise<number> {
  return native.ping(n)
}
