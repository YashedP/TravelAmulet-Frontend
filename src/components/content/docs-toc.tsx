'use client'

import { useEffect, useRef, useState } from 'react'
import type { DocHeading } from '@/lib/api/types'
import { onPress } from '@/lib/press'

export function DocsToc({ headings }: { headings: DocHeading[] }) {
  const [activeId, setActiveId] = useState('')
  const chosen = useRef<string | null>(null)
  const current = activeId || headings[0]?.id

  useEffect(() => {
    chosen.current = null
    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => Boolean(el))
    // the docs pane scrolls, not the window
    const pane = elements[0]?.closest<HTMLElement>('.docs-pane')
    const follow = () => {
      if (chosen.current || !elements.length) return
      const top = pane?.getBoundingClientRect().top ?? 0
      const height = pane?.clientHeight ?? innerHeight
      const scrolled = pane?.scrollTop ?? scrollY
      const room =
        (pane?.scrollHeight ?? document.documentElement.scrollHeight) - height
      const at = room > 0 ? Math.min(1, scrolled / room) : 0
      const line = top + 96 + at * (height - 96)
      let next = elements[0].id
      for (const element of elements)
        if (element.getBoundingClientRect().top <= line) next = element.id
      setActiveId(next)
    }
    const scroller: HTMLElement | Window = pane ?? window
    const release = (event: Event) => {
      if (
        event.type === 'pointerdown' &&
        (event.target as Element).closest('.toc')
      )
        return
      if (
        event instanceof KeyboardEvent &&
        ![
          'ArrowUp',
          'ArrowDown',
          'PageUp',
          'PageDown',
          'Home',
          'End',
          ' ',
        ].includes(event.key)
      )
        return
      chosen.current = null
    }
    const inputs = ['wheel', 'touchmove', 'keydown', 'pointerdown']
    inputs.forEach((type) =>
      window.addEventListener(type, release, { passive: true }),
    )
    scroller.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    follow()
    return () => {
      inputs.forEach((type) => window.removeEventListener(type, release))
      scroller.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
    }
  }, [headings])

  if (!headings.length) return null
  return (
    <nav className="toc" aria-label="Table of contents">
      <p className="small">On this page</p>
      {headings.map((heading) => (
        <TocLink
          key={heading.id}
          heading={heading}
          current={current === heading.id}
          onOpen={() => {
            chosen.current = heading.id
            setActiveId(heading.id)
            // keep the address a reader can share, and one step back for it
            // however often it is pressed, as the plain link did
            const { href } = new URL(`#${heading.id}`, location.href)
            if (href !== location.href)
              history.pushState(history.state, '', href)
            document
              .getElementById(heading.id)
              ?.scrollIntoView({ block: 'start', behavior: 'instant' })
          }}
        />
      ))}
    </nav>
  )
}

function TocLink({
  heading,
  current,
  onOpen,
}: {
  heading: DocHeading
  current: boolean
  onOpen: () => void
}) {
  return (
    <a
      href={`#${heading.id}`}
      className={heading.level === 3 ? 'sub' : undefined}
      aria-current={current ? 'location' : undefined}
      draggable={false}
      {...onPress(onOpen)}
    >
      {heading.text}
    </a>
  )
}
