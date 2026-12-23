'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

import { onPress } from '@/lib/press'
import { useChoice } from '@/lib/use-choice'

/**
 * The page a list of pages shows as current: the one just chosen, from the
 * first frame, while it is still loading. `open` takes the page's address
 * and, where that is not how the list names it, its name.
 */
export function usePressNavigation(page: string) {
  const router = useRouter()
  const [current, choose] = useChoice(page)
  const open = (href: string, name = href) =>
    choose(name, () => router.push(href))
  return { current, open }
}

/** One page in a list of them (the sidebar, the docs, the policies), opened on the press and loaded ahead. */
export function PressLink({
  href,
  current,
  opensOnPress = true,
  onOpen,
  className,
  children,
}: {
  href: string
  current: boolean
  /** Off in a drawer, which closes on the click. */
  opensOnPress?: boolean
  onOpen: () => void
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      className={className}
      href={href}
      // Only for pages that hold no session data: the app's own are static, so
      // warming them reads nothing about the person and calls no API
      // (AGENTS.md, Link Prefetch Rules).
      prefetch
      draggable={false}
      aria-current={current ? 'page' : undefined}
      {...onPress(onOpen, { mouse: opensOnPress })}
    >
      {children}
    </Link>
  )
}
