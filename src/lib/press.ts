import type { MouseEvent, PointerEvent } from 'react'

const isPlain = (event: MouseEvent) =>
  event.button === 0 &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

// there is one mouse, so one press at a time; it outlives a control that is
// drawn again between the press and the release
let pressed = false

/**
 * Handlers for a control that moves you around: a tab, a section, a row of a
 * list of pages. A mouse acts on the press, not the release. Touch and the
 * keyboard act on the click, so a finger can still scroll, and a link clicked
 * with a modifier stays the browser's. Never for a control that changes
 * something: sliding off no longer cancels it.
 */
export function onPress(act: () => void, { mouse = true } = {}) {
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      pressed = mouse && event.pointerType === 'mouse' && isPlain(event)
      if (pressed) act()
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (!isPlain(event) && event.currentTarget instanceof HTMLAnchorElement)
        return
      event.preventDefault()
      // detail is 0 for a click made by the keyboard or a screen reader
      const acted = pressed && event.detail > 0
      pressed = false
      if (!acted) act()
    },
  }
}

const resting = new WeakMap<EventTarget, ReturnType<typeof setTimeout>>()

/** How long the pointer rests on something before what it opens is read. */
const restMs = 50

/**
 * Handlers that read ahead what a control opens once a mouse rests on it, so
 * it is often there by the click. Passing over a list reads nothing.
 */
export function onPoint(warm: () => void) {
  return {
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== 'mouse') return
      clearTimeout(resting.get(event.currentTarget))
      resting.set(event.currentTarget, setTimeout(warm, restMs))
    },
    onPointerLeave: (event: PointerEvent<HTMLElement>) =>
      clearTimeout(resting.get(event.currentTarget)),
  }
}
