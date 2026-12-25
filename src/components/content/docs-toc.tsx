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
    const follow = () => {
      if (chosen.current || !elements.length) return
      const room = document.documentElement.scrollHeight - innerHeight
      const at = room > 0 ? Math.min(1, scrollY / room) : 0
      const line = 96 + at * (innerHeight - 96)
      let next = elements[0].id
      for (const element of elements)
        if (element.getBoundingClientRect().top <= line) next = element.id
      setActiveId(next)
    }
    const release = (event: Event) => {
      if (
        event.type === 'pointerdown' &&
        (event.target as Element).closest('.ta-docs-toc')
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
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    follow()
    return () => {
      inputs.forEach((type) => window.removeEventListener(type, release))
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
    }
  }, [headings])

  if (!headings.length) return null
  return (
    <nav className="ta-docs-toc" aria-labelledby="on-this-page">
      <p id="on-this-page">On this page</p>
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
      className={heading.level === 3 ? 'ta-docs-sub' : undefined}
      aria-current={current ? 'location' : undefined}
      draggable={false}
      {...onPress(onOpen)}
    >
      {heading.text}
    </a>
  )
}
