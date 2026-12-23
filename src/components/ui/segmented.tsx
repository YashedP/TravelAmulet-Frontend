'use client'
import * as React from 'react'
import { cn } from '@/lib/utils'

/** Mirrors syncSeg in system.js, including the unanimated initial placement. */
export function useSlidingSegment(ref: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const seg = ref.current
    if (!seg) return
    let ready: ReturnType<typeof setTimeout> | undefined
    const sync = () => {
      const on = seg.querySelectorAll<HTMLElement>(
        ':scope > button[aria-pressed="true"], :scope > button[data-state="on"]',
      )
      if (on.length !== 1) {
        clearTimeout(ready)
        ready = undefined
        if (seg.classList.contains('slide'))
          seg.classList.remove('slide', 'ready')
        return
      }
      const b = on[0]
      seg.style.setProperty('--tx', `${b.offsetLeft}px`)
      seg.style.setProperty('--ty', `${b.offsetTop}px`)
      seg.style.setProperty('--tw', `${b.offsetWidth}px`)
      seg.style.setProperty('--th', `${b.offsetHeight}px`)
      // placed first, animated after: ready (the transition) comes 60ms later.
      // Checked on every sync, not only when slide is added, so an effect that
      // runs twice (Strict Mode) or a className React rewrote still gets it.
      if (!seg.classList.contains('slide')) seg.classList.add('slide')
      if (!seg.classList.contains('ready') && ready === undefined)
        ready = setTimeout(() => {
          ready = undefined
          seg.classList.add('ready')
        }, 60)
    }
    sync()
    const changes = new MutationObserver(sync)
    changes.observe(seg, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      // class too: React rewrites the whole attribute when a caller's
      // className changes, which drops slide and ready; sync puts them back.
      attributeFilter: ['aria-pressed', 'data-state', 'hidden', 'class'],
    })
    const resize =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync)
    resize?.observe(seg)
    window.addEventListener('resize', sync)
    document.fonts?.ready.then(sync)
    return () => {
      clearTimeout(ready)
      changes.disconnect()
      resize?.disconnect()
      window.removeEventListener('resize', sync)
    }
  }, [ref])
}
export function Segmented({
  className,
  ref,
  ...props
}: React.ComponentProps<'div'>) {
  const element = React.useRef<HTMLDivElement | null>(null)
  useSlidingSegment(element)
  return (
    <div
      role="group"
      className={cn('seg', className)}
      ref={(node) => {
        element.current = node
        if (typeof ref === 'function') return ref(node)
        if (ref) ref.current = node
      }}
      {...props}
    />
  )
}
