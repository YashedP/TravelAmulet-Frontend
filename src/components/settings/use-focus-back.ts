import { useCallback, useRef } from 'react'

/**
 * A window opened by hand, not by a Radix trigger, does not know which button
 * asked for it. This gives that button the focus back when the window closes.
 */
export function useFocusBack() {
  const button = useRef<HTMLButtonElement>(null)
  const giveBack = useCallback((event: Event) => {
    event.preventDefault()
    // This runs a moment after the window is gone. Whoever has already moved on
    // (to a menu, say, which closes when it loses the focus) keeps their place.
    const now = document.activeElement
    if (now && now !== document.body) return
    button.current?.focus()
  }, [])
  return [button, giveBack] as const
}
