import { useRef } from 'react'
import type { GestureResponderEvent } from 'react-native'

/** A second tap of a double tap comes within this time, in ms. */
const DOUBLE_TAP_MS = 350

/**
 * An answer moves the check to the next item, and the next answer button comes under the same finger. The returned function is
 * false for a tap on another item that follows the last answer at once, so a double tap does not answer an item unseen.
 * A second tap on the same item passes. A press without an event, such as from a test, always passes.
 */
export function useTapGuard(): (item: string, event?: GestureResponderEvent) => boolean {
  const last = useRef<{ item: string; at: number }>(undefined)
  return (item, event) => {
    const at = event?.nativeEvent.timestamp
    if (at === undefined) return true
    if (last.current !== undefined && last.current.item !== item && at - last.current.at < DOUBLE_TAP_MS) return false
    last.current = { item, at }
    return true
  }
}
