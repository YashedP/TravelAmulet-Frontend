'use client'
import * as React from 'react'

/** The same anchor-centred origin as Sys.menu, on Radix's positioned wrapper. */
export function useFloatOrigin() {
  return React.useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    let disposed = false
    const place = () => {
      if (disposed || !el.parentElement) return
      const anchor = document.querySelector<HTMLElement>(
        `[aria-controls="${CSS.escape(el.id)}"]`,
      )
      if (!anchor) return
      const a = anchor.getBoundingClientRect(),
        r = el.parentElement.getBoundingClientRect(),
        w = el.offsetWidth
      el.style.transformOrigin = `${Math.max(0, Math.min(w, a.left + a.width / 2 - r.left))}px ${r.top < a.top ? '100%' : '0%'}`
    }
    const changes = new MutationObserver(place)
    // Radix attaches the content ref before its positioned parent is committed.
    queueMicrotask(() => {
      if (disposed) return
      place()
      if (el.parentElement)
        changes.observe(el.parentElement, {
          attributes: true,
          attributeFilter: ['style'],
        })
    })
    const resize =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    resize?.observe(el)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      disposed = true
      changes.disconnect()
      resize?.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [])
}
