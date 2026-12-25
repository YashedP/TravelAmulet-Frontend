'use client'

import { usePathname } from 'next/navigation'

import { PressLink, usePressNavigation } from '@/components/press-link'
import type { DocPage } from '@/lib/api/types'
import { docPageChildren, docsPageHref } from './content-utils'

/** Every page of the docs in reading order, a group before what is in it. */
function listed(page: DocPage, depth = 0): { page: DocPage; depth: number }[] {
  return docPageChildren(page).flatMap((child) => [
    { page: child, depth },
    ...listed(child, depth + 1),
  ])
}

/** The list of the docs' pages. One page needs none. */
export function DocsNavigation({
  tree,
  defaultPath = '',
}: {
  tree: DocPage
  defaultPath?: string
}) {
  const pathname = usePathname()
  const { current, open } = usePressNavigation(
    decodeURIComponent(pathname.replace(/^\/docs\/?/, '')) || defaultPath,
  )
  const pages = listed(tree)
  if (pages.length < 2) return null
  return (
    <nav className="ta-docs-pages" aria-label="Docs pages">
      {pages.map(({ page, depth }) => (
        <PressLink
          key={page.slug}
          className={depth > 0 ? 'ta-docs-under' : undefined}
          href={docsPageHref(page)}
          current={page.slug === current}
          onOpen={() => open(docsPageHref(page), page.slug)}
        >
          {page.title}
        </PressLink>
      ))}
    </nav>
  )
}
