'use client'

import { usePathname } from 'next/navigation'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { PublicFooter } from '@/components/marketing/public-footer'
import { PublicNavbar } from '@/components/marketing/public-navbar'
import { signInOpen, useSessionQuery } from '@/lib/api/session'
import { cn } from '@/lib/utils'

/**
 * The public reading frame (docs), held still as the app is: the navbar,
 * the list on the left and the footer never move. One pane beside the list
 * scrolls the page, and at its end the page lifts off the footer, which waits
 * still underneath. Nothing stretches when pulled past either end.
 */
export function PublicFrame({
  appName,
  sidebar,
  mobileNav,
  className,
  children,
}: {
  appName: string
  sidebar: ReactNode
  mobileNav?: ReactNode
  className?: string
  children: ReactNode
}) {
  const pathname = usePathname()
  const pane = useRef<HTMLDivElement>(null)
  const foot = useRef<HTMLDivElement>(null)
  // the navbar's action follows the session, as on the other public pages
  const { data: session } = useSessionQuery()
  useLayoutEffect(() => {
    // Reset before paint, including entry from a scrolled public page. Keep
    // direct heading links working by leaving hash positioning to the browser.
    if (!location.hash) pane.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  useLayoutEffect(() => {
    const scroller = pane.current
    const footer = foot.current
    if (!scroller || !footer) return
    // the page ends with room as tall as the footer, and the footer stops short
    // of the pane's scrollbar
    const measure = () => {
      scroller.style.setProperty('--foot', `${footer.offsetHeight}px`)
      scroller.style.setProperty(
        '--bar',
        `${scroller.offsetWidth - scroller.clientWidth}px`,
      )
    }
    measure()
    const sizes = new ResizeObserver(measure)
    sizes.observe(footer)
    sizes.observe(scroller)
    // held still, the footer is outside the pane's scrolling, so a wheel turn
    // over it is handed to the pane, and a link reached by Tab brings it out
    const still = () => getComputedStyle(footer).position === 'fixed'
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || !still()) return
      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? scroller.clientHeight
            : 1
      event.preventDefault()
      scroller.scrollBy({ top: event.deltaY * unit, behavior: 'instant' })
    }
    const focus = () => {
      if (still())
        scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'instant' })
    }
    footer.addEventListener('wheel', wheel, { passive: false })
    footer.addEventListener('focusin', focus)
    return () => {
      sizes.disconnect()
      footer.removeEventListener('wheel', wheel)
      footer.removeEventListener('focusin', focus)
    }
  }, [])
  return (
    <div className={cn('pg-docs docs-frame', className)}>
      <PublicNavbar
        appName={appName}
        isAuthenticated={session?.authenticated === true}
        requiresOnboarding={session?.requires_onboarding === true}
        signInOpen={signInOpen(session)}
      />
      <div className="app dwin">
        {sidebar}
        <div className="docs-pane" ref={pane}>
          <main className="main">
            <div className="sheet">
              {mobileNav}
              {children}
            </div>
          </main>
          <div className="docs-reveal" aria-hidden="true" />
          <div className="docs-foot" ref={foot}>
            <PublicFooter />
          </div>
        </div>
      </div>
    </div>
  )
}
